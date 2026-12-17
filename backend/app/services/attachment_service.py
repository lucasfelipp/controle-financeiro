import uuid
from pathlib import Path
from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session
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


def get_upload_dir() -> Path:
    p = Path("uploads/attachments")
    p.mkdir(parents=True, exist_ok=True)
    return p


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

        stored = uuid.uuid4().hex
        original = file.filename or "arquivo"
        ext = Path(original).suffix.lower()
        if ext:
            stored += ext

        upload_dir = get_upload_dir()
        (upload_dir / stored).write_bytes(content)

        att = Attachment(
            transaction_id=tx_id,
            user_id=user_id,
            original_filename=original,
            stored_filename=stored,
            content_type=content_type,
            size_bytes=len(content),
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

    def get(self, user_id: int, attachment_id: int) -> Attachment:
        att = self.db.query(Attachment).filter(Attachment.id == attachment_id).first()
        if not att:
            raise HTTPException(404, "Anexo não encontrado.")
        self._require_access(user_id, att.transaction_id)
        return att

    def delete(self, user_id: int, attachment_id: int) -> None:
        att = self.db.query(Attachment).filter(Attachment.id == attachment_id).first()
        if not att:
            raise HTTPException(404, "Anexo não encontrado.")
        self._require_owner(user_id, att.transaction_id)

        file_path = get_upload_dir() / att.stored_filename
        if file_path.exists():
            try:
                file_path.unlink()
            except Exception:
                pass

        self.db.delete(att)
        self.db.commit()