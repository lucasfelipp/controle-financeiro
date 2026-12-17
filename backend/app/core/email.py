import os
import resend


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

        api_key = os.getenv("RESEND_API_KEY", "").strip()
        sender = os.getenv("EMAIL_FROM", "onboarding@resend.dev").strip()

        if not api_key:
            # Fallback local: imprime o e-mail no terminal do Uvicorn
            print("\n" + "=" * 60)
            print("📧 [E-MAIL SIMULADO — RESEND_API_KEY NÃO CONFIGURADA]")
            print(f"Para: {to_email}")
            print(f"Assunto: {subject}")
            print(body)
            print("=" * 60 + "\n")
            return

        resend.api_key = api_key
        resend.Emails.send({
            "from": sender,
            "to": [to_email],
            "subject": subject,
            "text": body,
        })