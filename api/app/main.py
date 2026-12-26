from contextlib import asynccontextmanager
from fastapi import FastAPI
from app.db.repo import migrate
from app.routes.api import router


@asynccontextmanager
async def lifespan(app):
    migrate()
    yield


app = FastAPI(title="InfraCost", lifespan=lifespan)
app.include_router(router, prefix="/api")
