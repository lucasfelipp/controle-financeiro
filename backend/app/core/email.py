import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart


class EmailService:
    @staticmethod
    def send_password_reset(to_email: str, username: str, token: str) -> None:
        frontend_url = os.getenv("FRONTEND_URL", "http://localhost:5173")
        reset_link = f"{frontend_url}/reset-password?token={token}"

        subject = "Redefinição de senha — Controle Financeiro"
        body = f"""Olá!

Recebemos uma solicitação de redefinição de senha para a sua conta.

Seu nome de usuário (login) é: {username}

Para criar uma nova senha, clique no link abaixo (válido por 30 minutos):
{reset_link}

Se você não solicitou isso, basta ignorar este e-mail.
"""

        host = os.getenv("SMTP_HOST", "").strip()
        port = int(os.getenv("SMTP_PORT", "587") or 587)
        user = os.getenv("SMTP_USER", "").strip()
        password = os.getenv("SMTP_PASSWORD", "").strip()
        sender = os.getenv("SMTP_FROM", "Controle Financeiro <noreply@local>")

        if not host or not user:
            # Fallback local: imprime o e-mail no terminal do Uvicorn
            print("\n" + "=" * 60)
            print("📧 [E-MAIL SIMULADO — SMTP NÃO CONFIGURADO]")
            print(f"Para: {to_email}")
            print(f"Assunto: {subject}")
            print(body)
            print("=" * 60 + "\n")
            return

        msg = MIMEMultipart()
        msg["From"] = sender
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain", "utf-8"))

        with smtplib.SMTP(host, port) as server:
            server.starttls()
            server.login(user, password)
            server.send_message(msg)