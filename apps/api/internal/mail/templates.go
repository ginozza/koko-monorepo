package mail

import "fmt"

// Brand colors matching koko's academic aesthetic.
const (
	colorParchment  = "#f5f4ed"
	colorTerracotta = "#8f43cb"
	colorNearBlack  = "#141413"
	colorIvoryCard  = "#faf9f5"
)

// bgLayout wraps content in the parchment background card layout.
// Use this as the outer shell for every email.
func bgLayout(bodyHTML string) string {
	return fmt.Sprintf(`<!DOCTYPE html>
<html lang="es">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:%s;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Oxygen,Ubuntu,Cantarell,sans-serif;">
	<table role="presentation" width="100%%" cellpadding="0" cellspacing="0" style="background-color:%s;">
		<tr>
			<td align="center" style="padding:40px 16px;">
				<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%%;">
					<!-- Logo + Brand -->
					<tr>
						<td align="center" style="padding-bottom:32px;">
							<table role="presentation" cellpadding="0" cellspacing="0">
								<tr>
									<td align="center" style="vertical-align:middle;">
										<svg width="40" height="40" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
											<path d="M9 10h.01" stroke="%s" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
											<path d="M15 10h.01" stroke="%s" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
											<path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z" stroke="%s" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
										</svg>
									</td>
									<td style="padding-left:10px;vertical-align:middle;">
										<span style="font-size:24px;font-weight:700;letter-spacing:-0.02em;color:%s;font-family:'Playfair Display',Georgia,'Times New Roman',serif;">koko</span>
									</td>
								</tr>
							</table>
						</td>
					</tr>
					<!-- Card -->
					<tr>
						<td style="background-color:%s;border-radius:12px;padding:40px 32px;text-align:left;">
							%s
						</td>
					</tr>
					<!-- Footer -->
					<tr>
						<td align="center" style="padding-top:24px;">
							<p style="margin:0;font-size:12px;line-height:18px;color:#8a8a8a;">
								Koko Platform &mdash; Aprendizaje T&eacute;cnico de Alto Nivel
							</p>
						</td>
					</tr>
				</table>
			</td>
		</tr>
	</table>
</body>
</html>`, colorParchment, colorParchment, colorTerracotta, colorTerracotta, colorTerracotta, colorTerracotta, colorIvoryCard, bodyHTML)
}

// PasswordResetTemplate returns a full HTML email with a password-reset code.
func PasswordResetTemplate(name, code string) string {
	body := fmt.Sprintf(`
		<h1 style="margin:0 0 8px 0;font-size:22px;font-weight:700;color:%s;font-family:'Playfair Display',Georgia,'Times New Roman',serif;letter-spacing:-0.01em;">
			Hola, %s
		</h1>
		<p style="margin:0 0 20px 0;font-size:15px;line-height:24px;color:%s;">
			Has solicitado restablecer tu contrase&ntilde;a en <strong>Koko</strong>. Utiliza el siguiente c&oacute;digo para continuar:
		</p>
		<div style="background-color:%s;border:1px solid %s;border-radius:10px;padding:24px 16px;text-align:center;margin:0 0 20px 0;">
			<p style="margin:0 0 8px 0;font-size:13px;color:#6b6b6b;text-transform:uppercase;letter-spacing:1px;font-weight:600;">
				C&oacute;digo de verificaci&oacute;n
			</p>
			<span style="display:inline-block;font-size:36px;letter-spacing:8px;font-weight:700;color:%s;font-family:'Inter','SF Mono',Consolas,monospace;">
				%s
			</span>
		</div>
		<p style="margin:0 0 0 0;font-size:13px;line-height:20px;color:#6b6b6b;">
			Este c&oacute;digo expirar&aacute; en 15 minutos. Si no solicitaste este cambio, puedes ignorar este correo.
		</p>
`, colorTerracotta, name, colorNearBlack, colorParchment, colorParchment, colorTerracotta, code)

	return bgLayout(body)
}

// MentoringReminderTemplate returns a full HTML email reminding a user of an upcoming session.
func MentoringReminderTemplate(userName, sessionTitle, monitorName, sessionURL, scheduledAt string, durationMinutes int) string {
	body := fmt.Sprintf(`
		<h1 style="margin:0 0 8px 0;font-size:22px;font-weight:700;color:%s;font-family:'Playfair Display',Georgia,'Times New Roman',serif;letter-spacing:-0.01em;">
			Tu monitor&iacute;a empieza pronto, %s
		</h1>
		<p style="margin:0 0 20px 0;font-size:15px;line-height:24px;color:%s;">
			Tienes una sesi&oacute;n de monitor&iacute;a programada. Aqu&iacute; los detalles:
		</p>
		<div style="background-color:%s;border:1px solid rgba(143,67,203,0.15);border-radius:10px;padding:20px 24px;margin:0 0 20px 0;">
			<table role="presentation" cellpadding="0" cellspacing="0" width="100%%" style="border-collapse:collapse;">
				<tr>
					<td style="padding:6px 0;font-size:13px;color:#6b6b6b;width:90px;">T&iacute;tulo</td>
					<td style="padding:6px 0;font-size:14px;font-weight:600;color:%s;">%s</td>
				</tr>
				<tr>
					<td style="padding:6px 0;font-size:13px;color:#6b6b6b;">Monitor</td>
					<td style="padding:6px 0;font-size:14px;font-weight:600;color:%s;">%s</td>
				</tr>
				<tr>
					<td style="padding:6px 0;font-size:13px;color:#6b6b6b;">Fecha y hora</td>
					<td style="padding:6px 0;font-size:14px;font-weight:600;color:%s;">%s</td>
				</tr>
				<tr>
					<td style="padding:6px 0;font-size:13px;color:#6b6b6b;">Duraci&oacute;n</td>
					<td style="padding:6px 0;font-size:14px;font-weight:600;color:%s;">%d minutos</td>
				</tr>
			</table>
		</div>
		<table role="presentation" cellpadding="0" cellspacing="0">
			<tr>
				<td align="center" style="border-radius:8px;background-color:%s;padding:0;">
					<a href="%s" target="_blank" style="display:inline-block;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
						Unirse a la sesi&oacute;n
					</a>
				</td>
			</tr>
		</table>
		<p style="margin:20px 0 0 0;font-size:13px;line-height:20px;color:#6b6b6b;">
			Revisa la plataforma para m&aacute;s detalles. Si tienes preguntas, contacta al monitor.
		</p>
`, colorTerracotta, userName, colorNearBlack,
		colorParchment, colorNearBlack, sessionTitle,
		colorNearBlack, monitorName,
		colorNearBlack, scheduledAt,
		colorNearBlack, durationMinutes,
		colorTerracotta, sessionURL)

	return bgLayout(body)
}

// WelcomeTemplate returns a full HTML email welcoming a new user to koko.
func WelcomeTemplate(name string) string {
	body := fmt.Sprintf(`
		<h1 style="margin:0 0 8px 0;font-size:22px;font-weight:700;color:%s;font-family:'Playfair Display',Georgia,'Times New Roman',serif;letter-spacing:-0.01em;">
			Bienvenido a Koko, %s
		</h1>
		<p style="margin:0 0 16px 0;font-size:15px;line-height:24px;color:%s;">
			Nos alegra tenerte a bordo. Koko es la plataforma de aprendizaje t&eacute;cnico donde podr&aacute;s desarrollar habilidades pr&aacute;cticas en programaci&oacute;n, sistemas y tecnolog&iacute;a.
		</p>
		<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px 0;">
			<tr>
				<td style="padding:0 0 10px 0;font-size:14px;line-height:22px;color:%s;vertical-align:top;padding-right:8px;">&#10003;</td>
				<td style="padding:0 0 10px 0;font-size:14px;line-height:22px;color:%s;">Compiladores interactivos y sandbox de ejecuci&oacute;n</td>
			</tr>
			<tr>
				<td style="padding:0 0 10px 0;font-size:14px;line-height:22px;color:%s;vertical-align:top;padding-right:8px;">&#10003;</td>
				<td style="padding:0 0 10px 0;font-size:14px;line-height:22px;color:%s;">Inteligencia Artificial aplicada al aprendizaje</td>
			</tr>
			<tr>
				<td style="padding:0 0 10px 0;font-size:14px;line-height:22px;color:%s;vertical-align:top;padding-right:8px;">&#10003;</td>
				<td style="padding:0 0 10px 0;font-size:14px;line-height:22px;color:%s;">Sistemas operativos y entornos de desarrollo reales</td>
			</tr>
			<tr>
				<td style="padding:0 0 10px 0;font-size:14px;line-height:22px;color:%s;vertical-align:top;padding-right:8px;">&#10003;</td>
				<td style="padding:0 0 10px 0;font-size:14px;line-height:22px;color:%s;">Rutas de aprendizaje guiadas por instructores expertos</td>
			</tr>
		</table>
		<p style="margin:0 0 24px 0;font-size:15px;line-height:24px;color:%s;">
			Explora nuestros cursos y comienza tu viaje t&eacute;cnico hoy mismo.
		</p>
		<table role="presentation" cellpadding="0" cellspacing="0">
			<tr>
				<td align="center" style="border-radius:8px;background-color:%s;padding:0;">
					<a href="https://koko.dev/courses" target="_blank" style="display:inline-block;padding:12px 28px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">
						Ver cursos
					</a>
				</td>
			</tr>
		</table>
`, colorTerracotta, name, colorNearBlack, colorTerracotta, colorNearBlack, colorTerracotta, colorNearBlack, colorTerracotta, colorNearBlack, colorTerracotta, colorNearBlack, colorNearBlack, colorTerracotta)

	return bgLayout(body)
}
