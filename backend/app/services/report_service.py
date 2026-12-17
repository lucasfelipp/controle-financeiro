import io
from datetime import date
from decimal import Decimal
from typing import Optional
from sqlalchemy.orm import Session
from sqlalchemy import extract
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from fpdf import FPDF
from app.models.transaction import Transaction
from app.models.category import Category

class ReportService:
    def __init__(self, db: Session):
        self.db = db

    def _get_data(self, user_id: int, month: int, year: int, account_id: Optional[int] = None):
        query = self.db.query(Transaction).filter(
            Transaction.user_id == user_id,
            extract('month', Transaction.competence_date) == month,
            extract('year', Transaction.competence_date) == year
        )
        if account_id:
            query = query.filter(Transaction.account_id == account_id)
            
        return query.order_by(Transaction.competence_date).all()

    def generate_excel(self, user_id: int, month: int, year: int, account_id: Optional[int] = None) -> io.BytesIO:
        transactions = self._get_data(user_id, month, year, account_id)
        
        wb = Workbook()
        ws = wb.active
        ws.title = f"Relatório {month}-{year}"

        header_font = Font(bold=True, color="FFFFFF")
        header_fill = PatternFill(start_color="047857", end_color="047857", fill_type="solid")
        
        headers = ["Data", "Descrição", "Tipo", "Valor (R$)", "Status"]
        for col_num, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col_num, value=header)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center")

        for row_num, tx in enumerate(transactions, 2):
            ws.cell(row=row_num, column=1, value=tx.competence_date.strftime("%d/%m/%Y"))
            ws.cell(row=row_num, column=2, value=tx.description)
            ws.cell(row=row_num, column=3, value="Receita" if tx.type == "income" else "Despesa")
            ws.cell(row=row_num, column=4, value=float(tx.amount))
            ws.cell(row=row_num, column=5, value=tx.status.capitalize())

        ws.column_dimensions['A'].width = 12
        ws.column_dimensions['B'].width = 40
        ws.column_dimensions['C'].width = 15
        ws.column_dimensions['D'].width = 15
        ws.column_dimensions['E'].width = 15

        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        return output

    def generate_pdf(self, user_id: int, month: int, year: int, account_id: Optional[int] = None) -> io.BytesIO:
        transactions = self._get_data(user_id, month, year, account_id)
        
        pdf = FPDF()
        pdf.add_page()
        
        pdf.set_font("Helvetica", "B", 16)
        pdf.cell(0, 10, f"Relatorio Financeiro - {month:02d}/{year}", ln=True, align="C")
        pdf.ln(5)

        pdf.set_font("Helvetica", "B", 10)
        pdf.set_fill_color(4, 120, 87) 
        pdf.set_text_color(255, 255, 255)
        
        w = [25, 85, 25, 25, 30]
        headers = ["Data", "Descricao", "Tipo", "Valor", "Status"]
        for i in range(5):
            pdf.cell(w[i], 8, headers[i], border=1, align="C", fill=True)
        pdf.ln()

        pdf.set_font("Helvetica", "", 9)
        pdf.set_text_color(0, 0, 0)
        
        total_income = Decimal("0.00")
        total_expense = Decimal("0.00")

        for tx in transactions:
            desc = tx.description.encode('latin-1', 'replace').decode('latin-1')
            tipo = "Receita" if tx.type == "income" else "Despesa"
            status = tx.status.capitalize()
            valor = f"R$ {tx.amount:.2f}"

            if tx.type == "income":
                total_income += tx.amount
            else:
                total_expense += tx.amount

            pdf.cell(w[0], 7, tx.competence_date.strftime("%d/%m/%Y"), border=1, align="C")
            pdf.cell(w[1], 7, desc[:45], border=1) 
            pdf.cell(w[2], 7, tipo, border=1, align="C")
            pdf.cell(w[3], 7, valor, border=1, align="R")
            pdf.cell(w[4], 7, status, border=1, align="C")
            pdf.ln()

        pdf.ln(5)
        pdf.set_font("Helvetica", "B", 10)
        pdf.cell(0, 8, f"Total de Receitas: R$ {total_income:.2f}", ln=True)
        pdf.cell(0, 8, f"Total de Despesas: R$ {total_expense:.2f}", ln=True)
        pdf.cell(0, 8, f"Saldo do Periodo: R$ {(total_income - total_expense):.2f}", ln=True)

        output = io.BytesIO()
        pdf_output = pdf.output() 
        output.write(pdf_output)
        output.seek(0)
        return output