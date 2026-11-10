import uuid
from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient

from app.auth import get_current_user_id
from app.database import get_db
from app.enums import BadgeKind, Role
from app.services.admin_badges import with_counts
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
    rows = with_counts([counted, uncounted], {counted.id: 3}, "Rambu Pengakap Muda")

    assert rows[0].requirement_count == 3
    assert rows[1].requirement_count == 0
    assert all(row.top_award == "Rambu Pengakap Muda" for row in rows)
