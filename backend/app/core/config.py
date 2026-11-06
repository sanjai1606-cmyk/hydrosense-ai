"""
Application Configuration Settings.
Loads environment variables using Pydantic Settings.
"""
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import List


class Settings(BaseSettings):
    PROJECT_NAME: str = "Real-Time Groundwater Resource Evaluation"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    # Server settings
    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000
    SECRET_KEY: str = "dev-secret-key-change-in-production-12345678"

    # Database
    DATABASE_URL: str = "sqlite:///./groundwater.db"

    # Ingestion Security
    INGESTION_API_KEY: str = "dwlr-telemetry-secret-key-2026"

    # Automation & Alerts
    N8N_ALERT_WEBHOOK_URL: str = "http://localhost:5678/webhook/groundwater-alert"
    TELEGRAM_BOT_TOKEN: str = ""
    TELEGRAM_CHAT_ID: str = ""

    # CORS
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000,http://127.0.0.1:5173"

    @property
    def cors_origins(self) -> List[str]:
        if "*" in self.ALLOWED_ORIGINS:
            return ["*"]
        return [origin.strip() for origin in self.ALLOWED_ORIGINS.split(",") if origin.strip()]

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
