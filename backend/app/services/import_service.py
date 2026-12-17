import csv
import io
from datetime import datetime
from decimal import Decimal
from openpyxl import load_workbook
from fastapi import HTTPException
from sqlalchemy.orm import Session
from app.models.transaction import Transaction
from app.models.import_log import ImportLog

class ImportService:
    def __init__(self, db: Session = None):
        self.db = db

    def _parse_date(self, date_str: str):
        try:
            return datetime.strptime(date_str.strip(), "%d/%m/%Y").date()
        except ValueError:
            try:
                return datetime.strptime(date_str.strip(), "%Y-%m-%d").date()
            except ValueError:
                raise ValueError(f"Data inválida: {date_str}")

    def _parse_value(self, val_str: str) -> Decimal:
        clean_val = val_str.replace("R$", "").replace(".", "").replace(",", ".").strip()
        return Decimal(clean_val)

    def preview_file(self, file_content: bytes, filename: str) -> dict:
        columns = []
        rows = []
        
        try:
            if filename.endswith(".csv"):
                decoded = file_content.decode("utf-8", errors="ignore")
                dialect = csv.Sniffer().sniff(decoded[:1024], delimiters=";,")
                reader = csv.DictReader(io.StringIO(decoded), dialect=dialect)
                columns = reader.fieldnames or []
                for i, row in enumerate(reader):
                    if i >= 5: break
                    rows.append(row)
                    
            elif filename.endswith(".xlsx") or filename.endswith(".xls"):
                wb = load_workbook(filename=io.BytesIO(file_content), data_only=True)
                sheet = wb.active
                columns = [str(cell.value) for cell in sheet[1] if cell.value is not None]
                for row in sheet.iter_rows(min_row=2, max_row=6, values_only=True):
                    row_dict = {}
                    for idx, val in enumerate(row):
                        if idx < len(columns):
                            row_dict[columns[idx]] = str(val) if val is not None else ""
                    rows.append(row_dict)
            else:
                raise HTTPException(status_code=400, detail="Formato não suportado.")
                
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Erro ao ler arquivo: {str(e)}")

        return {"filename": filename, "columns": columns, "rows": rows}

    def confirm_import(self, user_id: int, account_id: int, file_content: bytes, filename: str):
        imported_count = 0
        duplicated_count = 0
        
        try:
            rows_to_process = []
            
            if filename.endswith(".csv"):
                decoded = file_content.decode("utf-8", errors="ignore")
                dialect = csv.Sniffer().sniff(decoded[:1024], delimiters=";,")
                reader = csv.DictReader(io.StringIO(decoded), dialect=dialect)
                rows_to_process = list(reader)
                
            elif filename.endswith((".xlsx", ".xls")):
                wb = load_workbook(filename=io.BytesIO(file_content), data_only=True)
                sheet = wb.active
                columns = [str(cell.value) for cell in sheet[1] if cell.value is not None]
                
                for row in sheet.iter_rows(min_row=2, values_only=True):
                    if not any(row): continue
                    row_dict = {}
                    for idx, val in enumerate(row):
                        if idx < len(columns):
                            row_dict[columns[idx]] = str(val) if val is not None else ""
                    rows_to_process.append(row_dict)

            for row in rows_to_process:
                date_str = row.get("Data") or row.get("data") or ""
                desc = row.get("Descrição") or row.get("descricao") or row.get("Descricao") or "Importado"
                tipo_str = row.get("Tipo") or row.get("tipo") or "Despesa"
                val_str = row.get("Valor (R$)") or row.get("Valor") or row.get("valor") or "0"
                status_str = row.get("Status") or row.get("status") or "Pendente"

                if not date_str or not val_str:
                    continue

                try:
                    tx_date = self._parse_date(date_str)
                    tx_amount = self._parse_value(val_str)
                    
                    tx_type = "expense" if "despesa" in tipo_str.lower() else "income"
                    tx_status = "pending"
                    if "pago" in status_str.lower(): tx_status = "paid"
                    if "recebido" in status_str.lower(): tx_status = "received"

                    # --- A TRAVA ANTI-DUPLICIDADE ---
                    existing = self.db.query(Transaction).filter(
                        Transaction.user_id == user_id,
                        Transaction.account_id == account_id,
                        Transaction.transaction_date == tx_date,
                        Transaction.description == desc,
                        Transaction.amount == tx_amount
                    ).first()

                    if existing:
                        duplicated_count += 1
                        continue # Pula esta linha e vai para a próxima
                    # --------------------------------

                    new_tx = Transaction(
                        user_id=user_id,
                        account_id=account_id,
                        type=tx_type,
                        description=desc,
                        amount=tx_amount,
                        paid_amount=tx_amount if tx_status in ("paid", "received") else Decimal("0.00"),
                        transaction_date=tx_date,
                        competence_date=tx_date,
                        status=tx_status
                    )
                    self.db.add(new_tx)
                    imported_count += 1
                    
                except Exception as e:
                    print(f"Erro na linha: {row} - {e}")
                    continue

            if imported_count > 0:
                log = ImportLog(user_id=user_id, filename=filename, records_imported=imported_count)
                self.db.add(log)
            
            self.db.commit()
            return {"imported": imported_count, "duplicated": duplicated_count}

        except Exception as e:
            self.db.rollback()
            raise HTTPException(status_code=500, detail=f"Erro ao processar importação: {str(e)}")