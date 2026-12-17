from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.user import User
from app.schemas.attachment import AttachmentOut
from app.services.attachment_service import AttachmentService, get_upload_dir

router = APIRouter(tags=["Anexos"])


@router.post(
    "/transactions/{tx_id}/attachments",
    response_model=AttachmentOut,
    status_code=201,
)
async def upload_attachment(
    tx_id: int,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return await AttachmentService(db).upload(current_user.id, tx_id, file)


@router.get(
    "/transactions/{tx_id}/attachments",
    response_model=list[AttachmentOut],
)
def list_attachments(
    tx_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return AttachmentService(db).list(current_user.id, tx_id)


@router.get("/attachments/{attachment_id}/download")
def download_attachment(
    attachment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    att = AttachmentService(db).get(current_user.id, attachment_id)
    file_path = get_upload_dir() / att.stored_filename
    if not file_path.exists():
        raise HTTPException(404, "Arquivo não encontrado no servidor.")
    return FileResponse(
        path=file_path,
        filename=att.original_filename,
        media_type=att.content_type,
    )


@router.delete("/attachments/{attachment_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_attachment(
    attachment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    AttachmentService(db).delete(current_user.id, attachment_id)