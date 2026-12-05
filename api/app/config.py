from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    app_name: str = "Anubhav Elhence — Physical AI & Systems API"
    environment: str = "production"
    supabase_url: str = "https://ifdpgpqubiwmnyexinlx.supabase.co"
    supabase_service_role_key: str = ""
    supabase_anon_key: str = ""
    supabase_bucket: str = "anubhavelhencewebsite"
    database_url: str = ""
    cors_origins: str = "http://localhost:3000,https://anubhavelhence.com,https://www.anubhavelhence.com"

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def storage_public_base(self) -> str:
        return f"{self.supabase_url.rstrip('/')}/storage/v1/object/public/{self.supabase_bucket}"

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()
