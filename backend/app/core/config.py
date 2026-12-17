from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    APP_NAME: str = "Controle Financeiro Pessoal"
    DATABASE_URL: str = "sqlite:///./finance.db"
    SECRET_KEY: str = "dev-secret-change-me"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://127.0.0.1:5173"]

    # Diz ao Pydantic para ler o arquivo .env
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

# Instância global que será importada pelos outros arquivos
settings = Settings()