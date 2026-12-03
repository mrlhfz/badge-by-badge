import uuid
from datetime import UTC, datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.catalog import Level, Stream
from app.models.progress import Badge, Requirement
from app.schemas.admin_badges import (
    BadgeAdminOut,
    BadgeBaseOut,
    BadgeCreate,
    BadgeUpdate,
)


# Loads a badge, deleted or not, or returns 404
def get_badge_or_404(db: Session, badge_id: uuid.UUID) -> Badge:
    badge = db.get(Badge, badge_id)
    if badge is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Badge not found"
        )
    return badge


# The level and stream must exist; a missing one is a 404
def assert_level_and_stream_exist(
    db: Session, level_id: uuid.UUID, stream_id: uuid.UUID | None
) -> None:
    if db.get(Level, level_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Level not found"
        )
    if stream_id is not None and db.get(Stream, stream_id) is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Stream not found"
        )


# The 409 for a name already in use. A deleted badge still holds its name, so say so when it's the cause.
def duplicate_name_error(
    db: Session, level_id: uuid.UUID, stream_id: uuid.UUID | None, name: str
) -> HTTPException:
    deleted_holder = db.scalar(
        select(Badge.id)
        .where(
            Badge.level_id == level_id,
            Badge.stream_id == stream_id,
            Badge.name == name,
            Badge.deleted_at.is_not(None),
        )
        .limit(1)
    )
    detail = (
        "A deleted badge already uses this name here"
        if deleted_holder
        else "A badge with this name already exists here"
    )
    return HTTPException(status_code=status.HTTP_409_CONFLICT, detail=detail)


# Fills in each badge's live requirement count and its level's top award.
# Kept apart from the queries so the logic can be tested without a database.
def with_counts(
    badges: list[Badge],
    counts: dict[uuid.UUID, int],
    top_awards: dict[uuid.UUID, str],
) -> list[BadgeAdminOut]:
    return [
        BadgeAdminOut(
            # Copy the Badge row's own fields through the base schema
            **BadgeBaseOut.model_validate(badge).model_dump(),
            # A badge with no live requirements has no row in counts, so it counts as 0
            requirement_count=counts.get(badge.id, 0),
            # Each badge gets the top award of its own level
            top_award=top_awards.get(badge.level_id, ""),
        )
        for badge in badges
    ]


# Every badge, or just one level's badges, including soft-deleted ones, in display order
# Not paged on purpose: the catalog is small for the MVP. Add limit and offset if it grows
def list_badges(db: Session, level_id: uuid.UUID | None = None) -> list[BadgeAdminOut]:
    # Joining Level brings each badge's top award with it, and lets the list follow level order
    query = (
        select(Badge, Level.top_award)
        .join(Level, Level.id == Badge.level_id)
        # Level first, then path order so the list follows the order Scouts complete it; off-path badges go last
        .order_by(Level.sort_order, Badge.path_row.nulls_last(), Badge.sort_order)
    )
    # One query counts the live requirements of every badge it covers
    count_query = (
        select(Requirement.badge_id, func.count(Requirement.id))
        .join(Badge, Badge.id == Requirement.badge_id)
        .where(Requirement.deleted_at.is_(None))
        .group_by(Requirement.badge_id)
    )
    # Narrow both queries only when one level was asked for
    if level_id is not None:
        query = query.where(Badge.level_id == level_id)
        count_query = count_query.where(Badge.level_id == level_id)
    rows = db.execute(query).all()
    counts = dict(db.execute(count_query).all())
    badges = [badge for badge, _ in rows]
    top_awards = {badge.level_id: award for badge, award in rows}
    return with_counts(badges, counts, top_awards)


# Wraps one saved badge with its requirement count and its level's top award,
# so create and edit return the same shape as the list
def with_one_count(db: Session, badge: Badge) -> BadgeAdminOut:
    # Count only this badge's live (not deleted) requirements
    count = db.scalar(
        select(func.count(Requirement.id)).where(
            Requirement.badge_id == badge.id,
            Requirement.deleted_at.is_(None),
        )
    )
    # The level supplies the top award text
    level = db.get(Level, badge.level_id)
    top_award = level.top_award if level else ""
    # Reuse with_counts so the output shape is built in one place
    return with_counts([badge], {badge.id: count or 0}, {badge.level_id: top_award})[0]


# Creates a badge; a duplicate name at the same level and stream is a 409
def create_badge(db: Session, body: BadgeCreate) -> Badge:
    assert_level_and_stream_exist(db, body.level_id, body.stream_id)
    badge = Badge(**body.model_dump())
    db.add(badge)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise duplicate_name_error(db, body.level_id, body.stream_id, body.name)
    db.refresh(badge)
    return badge


# Changes a badge; only the fields that were sent are changed. A deleted badge can't be changed.
def update_badge(db: Session, badge: Badge, body: BadgeUpdate) -> Badge:
    if badge.deleted_at is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This badge is deleted, so it can't be changed",
        )
    changes = body.model_dump(exclude_unset=True)
    target_level = changes.get("level_id", badge.level_id)
    target_stream = changes.get("stream_id", badge.stream_id)
    target_name = changes.get("name", badge.name)
    assert_level_and_stream_exist(db, target_level, target_stream)
    for field, value in changes.items():
        setattr(badge, field, value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise duplicate_name_error(db, target_level, target_stream, target_name)
    db.refresh(badge)
    return badge


# Every level and stream, for the Admin's dropdowns
def catalog(db: Session) -> dict:
    levels = db.scalars(select(Level).order_by(Level.sort_order)).all()
    streams = db.scalars(select(Stream).order_by(Stream.name)).all()
    return {"levels": list(levels), "streams": list(streams)}


# Soft-deletes a badge: it's hidden from Scouts, but its entries and history stay
def soft_delete_badge(db: Session, badge: Badge) -> None:
    badge.deleted_at = datetime.now(UTC)
    db.commit()
