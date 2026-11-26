# Seguridad — backlog servidor y repositorios

**Última revisión:** 2026-07-13
**Estado:** auditoría hecha; **sin cambios aplicados** (pendiente próxima sesión).

Este documento recoge hallazgos de la revisión de secretos en **Eligr** y **FoodRanker** (Gitea + GitHub) y las acciones recomendadas para más adelante.

---

## Resumen ejecutivo

| Proyecto | ¿Secretos en git/remotos? | Acción urgente |
|----------|---------------------------|----------------|
| **Eligr** | No | Ninguna |
| **FoodRanker** | No (archivos sensibles en `.gitignore`) | Rotar claves si se publicó APK; endurecer arquitectura API |

---

## Eligr

### Remotos

| Remote | URL | Rama |
|--------|-----|------|
| `gitea` | `http://192.168.1.19:3000/sdelapenya/Eligr.git` | `master` |
| `github` | `https://github.com/sdelapenya/Eligr.git` | `master` |

### Hallazgos

- No hay `.env`, contraseñas, tokens ni API keys en el código versionado.
- `scripts/keystore.properties.example` solo usa placeholders (`TU_STORE_PASSWORD`).
- Historial git sin claves `AIza…`, `ghp_`, etc.

### Riesgo menor (documentación)

- La IP LAN del Gitea (`192.168.1.19`) aparece en `docs/cursor-handoff.md` y `.cursor/rules/eligr.mdc`.
- Relevante solo si el repo pasa a **público**.

### Pendiente (futuro próximo)

- [ ] Si Eligr en GitHub es público: sustituir la IP por texto genérico (`<gitea-lan>`) o mover URLs a documentación privada.
- [ ] Antes de Play Store: generar keystore de producción; no versionar `android/keystore.properties` ni `credentials.json` (EAS).
- [ ] Completar `docs/privacy-policy.md` con responsable y email de contacto reales antes de enlazar en Play Console.

---

## FoodRanker

### Remotos

| Remote | URL | Rama |
|--------|-----|------|
| `gitea` | `http://192.168.1.19:3000/sdelapenya/foodranker.git` | `main` |
| `origin` (GitHub) | `https://github.com/sdelapenya/FoodRanker.git` | `main` |

### Archivos sensibles — solo local (correcto)

Están en `.gitignore` y **no** están en GitHub/Gitea (verificado 2026-07-13):

| Archivo | Contenido |
|---------|-----------|
| `local.properties` | Pexels API, Google Vision API, contraseñas keystore, ruta `.jks` |
| `app/google-services.json` | Config Firebase (API keys, OAuth) |
| `foodranker-keystore.jks` | Keystore de firma |

### En el repo (esperado en Android)

- `default_web_client_id` en `strings.xml` — OAuth Google (restringido por package + SHA en Firebase).
- IDs de AdMob en `AdManager.kt` — públicos por diseño en el APK.
- `foodranker.app@gmail.com` — contacto en política de privacidad, no es credencial.

### Riesgo de arquitectura (no es fallo de git)

`app/build.gradle.kts` inyecta `VISION_API_KEY` y `PEXELS_API_KEY` en `BuildConfig` desde `local.properties`. Un APK release puede exponer esas claves al descompilar.

**Dirección recomendada:** usar Cloud Functions (`functions/`) o backend para Vision/Pexels; el cliente solo llama endpoints autenticados.

### Pendiente (futuro próximo)

- [ ] **Rotar** claves Pexels, Google Vision y contraseña del keystore (precaución; vivían solo en `local.properties` local).
- [ ] Mover validación Vision y seed Pexels al backend; quitar keys del `BuildConfig` del APK.
- [ ] Revisar restricciones en Google Cloud Console y Firebase (API keys por package/SHA, cuotas, alertas).
- [ ] Sacar `app/debug/app-debug.aab` del historial git (no es secret, pero no debería estar versionado).
- [ ] Confirmar que `google-services.json` y `local.properties` nunca se commitearon (`git log --all -- local.properties`).

---

## Gitea (servidor local)

### Pendiente infraestructura

- [ ] Mantener Gitea en red local o detrás de VPN; no exponer `:3000` a internet sin reverse proxy + TLS.
- [ ] Usar tokens de acceso personales en lugar de contraseña para `git push` HTTP.
- [ ] Revisar permisos OAuth de Git Credential Manager en Gitea periódicamente.
- [ ] Backups del volumen/datos de Gitea (`192.168.1.19`).

---

## Comandos útiles para re-auditar

```powershell
# Eligr
Set-Location e:\Eligr
git grep -i -E "(password\s*=|secret\s*=|AIza|ghp_|sk-)" HEAD
git ls-files | Select-String -Pattern '\.env|credentials|keystore|\.jks'

# FoodRanker
Set-Location E:\FoodRanker
git check-ignore -v local.properties app/google-services.json
git grep -i -E "(AIza|password\s*=|PEXELS_API_KEY=)" HEAD
git log --all --oneline -- local.properties app/google-services.json
```

---

## Notas de sesión

- 2026-07-13: auditoría solicitada por el usuario; **no se aplicaron cambios** en código ni en remotos.
- Próximo paso cuando el usuario lo pida: ejecutar ítems marcados arriba según prioridad (rotación de claves FoodRanker + endurecer APIs).
