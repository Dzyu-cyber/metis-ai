from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Metis AI Service"
    environment: str = "development"

    spring_boot_base_url: str = "http://localhost:8080"
    spring_boot_timeout: float = 15.0

    gemini_api_key: str
    gemini_model: str = "gemini-3.8-flash"
    embedding_model: str = Field(
        default="gemini-embedding-001",
        validation_alias="GEMINI_EMBEDDING_MODEL",
    )

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()
