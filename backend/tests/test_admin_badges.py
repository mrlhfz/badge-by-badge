import uuid
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.auth import get_current_user_id
from app.database import get_db
from app.enums import BadgeKind, Role
from app.models.progress import Badge
from app.services.admin_badges import with_counts, with_one_count
from main import app


# Stands in for a database session whose role lookup returns a fixed role
class FakeSession:
    def __init__(self, role):
        self.role = role

    def scalar(self, statement):
        return self.role


@pytest.fixture
def client_as():
    # Returns a test client that is logged in with the given role
    def make(role):
        app.dependency_overrides[get_current_user_id] = lambda: str(uuid.uuid4())
        app.dependency_overrides[get_db] = lambda: FakeSession(role)
        return TestClient(app)

    yield make
    app.dependency_overrides.clear()


# A Scout is refused by the Admin badge routes
def test_scout_is_refused_on_admin_badges(client_as):
    response = client_as(Role.Scout).get(f"/admin/badges?level_id={uuid.uuid4()}")
    assert response.status_code == 403


# A Leader is refused by the Admin badge routes too
def test_leader_is_refused_on_admin_badges(client_as):
    response = client_as(Role.Leader).get(f"/admin/badges?level_id={uuid.uuid4()}")
    assert response.status_code == 403


# Each badge gets its live requirement count; a badge with none gets 0, and every badge gets the level's top award
def test_with_counts_fills_each_badge_from_its_count():
    counted = SimpleNamespace(
        id=uuid.uuid4(),
        level_id=uuid.uuid4(),
        stream_id=None,
        name="Memasak",
        description="",
        sort_order=1,
        kind=BadgeKind.Skill,
        path_row=None,
        deleted_at=None,
    )
    uncounted = SimpleNamespace(
        id=uuid.uuid4(),
        level_id=counted.level_id,
        stream_id=None,
        name="Pandu Arah",
        description="",
        sort_order=2,
        kind=BadgeKind.Skill,
        path_row=None,
        deleted_at=None,
    )
    rows = with_counts(
        [counted, uncounted],
        {counted.id: 3},
        {counted.level_id: "Rambu Pengakap Muda"},
    )

    assert rows[0].requirement_count == 3
    assert rows[1].requirement_count == 0
    assert all(row.top_award == "Rambu Pengakap Muda" for row in rows)


# With badges from two levels, each badge gets the top award of its own level
def test_with_counts_gives_each_badge_its_own_levels_top_award():
    muda = SimpleNamespace(
        id=uuid.uuid4(),
        level_id=uuid.uuid4(),
        stream_id=None,
        name="Memasak",
        description="",
        sort_order=1,
        kind=BadgeKind.Skill,
        path_row=None,
        deleted_at=None,
    )
    laut = SimpleNamespace(
        id=uuid.uuid4(),
        level_id=uuid.uuid4(),
        stream_id=None,
        name="Pandu Arah",
        description="",
        sort_order=1,
        kind=BadgeKind.Skill,
        path_row=None,
        deleted_at=None,
    )
    awards = {
        muda.level_id: "Rambu Pengakap Muda",
        laut.level_id: "Rambu Pengakap Laut",
    }

    rows = with_counts([muda, laut], {}, awards)

    assert rows[0].top_award == "Rambu Pengakap Muda"
    assert rows[1].top_award == "Rambu Pengakap Laut"


# A session stand-in for with_one_count: scalar() gives the count, get() gives the level
class FakeCountSession:
    def __init__(self, count, level):
        self.count = count
        self.level = level

    def scalar(self, statement):
        return self.count

    def get(self, model, key):
        return self.level


# A real Badge row has no count or top award; with_one_count adds both, so the response model accepts it
def test_with_one_count_builds_the_response_from_a_real_badge():
    badge = Badge(
        id=uuid.uuid4(),
        level_id=uuid.uuid4(),
        stream_id=None,
        name="Memasak",
        description="",
        sort_order=1,
        kind=BadgeKind.Skill,
        path_row=None,
        deleted_at=None,
    )
    level = SimpleNamespace(top_award="Rambu Pengakap Muda")

    row = with_one_count(FakeCountSession(2, level), badge)

    assert row.requirement_count == 2
    assert row.top_award == "Rambu Pengakap Muda"


# A session for the Admin list route: scalar() gives the role, and each execute()
# gives the next prepared list of rows, in the order list_badges runs its queries
class FakeListSession:
    def __init__(self, role, results):
        self.role = role
        self.results = list(results)

    def scalar(self, statement):
        return self.role

    def execute(self, statement):
        return SimpleNamespace(all=lambda: self.results.pop(0))


# An Admin can list badges with no level_id; each badge carries its count and level's top award
def test_admin_lists_badges_without_a_level_id(client_as):
    badge = Badge(
        id=uuid.uuid4(),
        level_id=uuid.uuid4(),
        stream_id=None,
        name="Memasak",
        description="",
        sort_order=1,
        kind=BadgeKind.Skill,
        path_row=None,
        deleted_at=None,
    )
    client = client_as(Role.Admin)
    # First execute() is the badge query (badge, top award); second is the requirement counts
    session = FakeListSession(
        Role.Admin, [[(badge, "Rambu Pengakap Muda")], [(badge.id, 2)]]
    )
    app.dependency_overrides[get_db] = lambda: session

    response = client.get("/admin/badges")

    assert response.status_code == 200
    body = response.json()
    assert len(body) == 1
    assert body[0]["requirement_count"] == 2
    assert body[0]["top_award"] == "Rambu Pengakap Muda"
