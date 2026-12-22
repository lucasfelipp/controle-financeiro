import os
import uuid
from pathlib import Path
from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session
from supabase import create_client, Client

from app.models.attachment import Attachment
from app.models.transaction import Transaction
from app.models.transaction_share import TransactionShare

ALLOWED_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "application/pdf",
}
MAX_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
BUCKET_NAME = "attachments"


def _get_supabase() -> Client:
    url = os.getenv("SUPABASE_URL", "").strip()
    key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not url or not key:
        raise HTTPException(
            status_code=500,
            detail="Supabase Storage não configurado (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY).",
        )
    return create_client(url, key)


class AttachmentService:
    def __init__(self, db: Session):
        self.db = db

    def _require_owner(self, user_id: int, tx_id: int) -> Transaction:
        tx = self.db.query(Transaction).filter(Transaction.id == tx_id).first()
        if not tx:
            raise HTTPException(404, "Movimentação não encontrada.")
        if tx.user_id != user_id:
            raise HTTPException(403, "Apenas o dono pode gerenciar anexos.")
        return tx

    def _require_access(self, user_id: int, tx_id: int) -> Transaction:
        tx = self.db.query(Transaction).filter(Transaction.id == tx_id).first()
        if not tx:
            raise HTTPException(404, "Movimentação não encontrada.")
        is_owner = tx.user_id == user_id
        has_share = (
            self.db.query(TransactionShare)
            .filter(
                TransactionShare.transaction_id == tx_id,
                TransactionShare.user_id == user_id,
            )
            .first()
        )
        if not is_owner and not has_share:
            raise HTTPException(403, "Sem acesso a esta movimentação.")
        return tx

    async def upload(self, user_id: int, tx_id: int, file: UploadFile) -> Attachment:
        self._require_owner(user_id, tx_id)

        content_type = file.content_type or "application/octet-stream"
        if content_type not in ALLOWED_TYPES:
            raise HTTPException(
                400, f"Tipo de arquivo não permitido: {content_type}"
            )

        content = await file.read()
        if len(content) == 0:
            raise HTTPException(400, "Arquivo vazio.")
        if len(content) > MAX_SIZE_BYTES:
            raise HTTPException(400, "Arquivo maior que o limite de 5 MB.")

        original = file.filename or "arquivo"
        ext = Path(original).suffix.lower()
        unique = uuid.uuid4().hex
        stored_filename = f"{unique}{ext}" if ext else unique
        storage_path = f"user_{user_id}/tx_{tx_id}/{stored_filename}"

        sb = _get_supabase()
        try:
            sb.storage.from_(BUCKET_NAME).upload(
                path=storage_path,
                file=content,
                file_options={
                    "content-type": content_type,
                    "cache-control": "3600",
                    "upsert": "false",
                },
            )
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Falha ao enviar arquivo para o Storage: {e}",
            )

        att = Attachment(
            transaction_id=tx_id,
            user_id=user_id,
            original_filename=original,
            stored_filename=stored_filename,
            content_type=content_type,
            size_bytes=len(content),
            storage_path=storage_path,
        )
        self.db.add(att)
        self.db.commit()
        self.db.refresh(att)
        return att

    def list(self, user_id: int, tx_id: int) -> list[Attachment]:
        self._require_access(user_id, tx_id)
        return (
            self.db.query(Attachment)
            .filter(Attachment.transaction_id == tx_id)
            .order_by(Attachment.created_at.desc())
            .all()
        )

    def download(self, user_id: int, attachment_id: int) -> tuple[bytes, str, str]:
        """Retorna (conteúdo, content_type, filename_original)."""
        att = self.db.query(Attachment).filter(Attachment.id == attachment_id).first()
        if not att:
            raise HTTPException(404, "Anexo não encontrado.")
        self._require_access(user_id, att.transaction_id)

        if not att.storage_path:
            raise HTTPException(
                404,
                "Anexo antigo (sem storage_path). Ele não está mais disponível na nuvem.",
            )

        sb = _get_supabase()
        try:
            data = sb.storage.from_(BUCKET_NAME).download(att.storage_path)
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Falha ao baixar arquivo do Storage: {e}",
            )
        return data, att.content_type, att.original_filename

    def delete(self, user_id: int, attachment_id: int) -> None:
        att = self.db.query(Attachment).filter(Attachment.id == attachment_id).first()
        if not att:
            raise HTTPException(404, "Anexo não encontrado.")
        self._require_owner(user_id, att.transaction_id)

        if att.storage_path:
            sb = _get_supabase()
            try:
                sb.storage.from_(BUCKET_NAME).remove([att.storage_path])
            except Exception:
                pass

        self.db.delete(att)
        self.db.commit()