from pydantic import BaseModel
from typing import List, Dict

class ImportPreview(BaseModel):
    filename: str
    columns: List[str]
    rows: List[Dict[str, str]]

class ImportConfirm(BaseModel):
    account_id: int
    filename: str