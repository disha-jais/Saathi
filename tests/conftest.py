import pytest


def pytest_configure(config):
    config.addinivalue_line("markers", "varied: let Saathi use its different wordings")


@pytest.fixture(autouse=True)
def usual_wording(request, monkeypatch):
    """Saathi varies its everyday lines. Other tests check what it says, so they get the first wording every time."""
    if "varied" not in request.keywords:
        import call_engine
        monkeypatch.setattr(call_engine, "MORE", {})
