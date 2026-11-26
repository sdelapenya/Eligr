# Play signing + EAS — Eligr

**Package:** `com.sdelapenya.eligr`  
**Privacy (Play Console):** https://sdelapenya.github.io/Eligr/privacy.html (GitHub Pages activo y URL verificada)
**Profile EAS:** `production` → AAB (`eas.json`)

## Estado (2026-08-31)

| Paso | Estado |
|------|--------|
| Package / iconos / privacy HTTPS | Hecho |
| Login Expo (`eas login`) | Hecho — `sdelapenya` / `sdelapenya-apps` |
| Credenciales Android en EAS | Hecho — keystore de producción administrado por Expo |
| `eas build --platform android --profile production` | Hecho — `0.1.0 (6)` generado y verificado |
| Subida Internal Testing | Hecho — build 6 disponible para la lista `Internos` desde 2026-08-31 |

### AAB publicada en prueba interna

- Build EAS: `aa1b16db-2698-4738-ad7d-c82715b7f287`
- Archivo local ignorado por Git: `dist/Eligr-0.1.0-build6-production.aab`
- Artefacto EAS: `https://expo.dev/artifacts/eas/RH5lt_2lLaIZB8oOBLHERXMDUNRPY62ddfGoN5MHk78.aab`
- Package / versión: `com.sdelapenya.eligr`, `0.1.0`, `versionCode 6`
- SHA-256 del AAB: `038DD4AF388AEADAAF9D635CDDA04FE8D03B8EAE0095842AE16FD9D6178E5B39`
- Certificado de subida SHA-256: `52:AB:EE:90:09:18:34:EB:C1:4A:FC:0B:9B:30:81:C4:CD:A7:9E:02:00:59:5A:1D:E6:DF:B5:FE:2A:89:A2:9E`
- Verificación: `bundletool 1.18.1 validate` OK y `jarsigner -verify` OK.
- Manifest: `compileSdkVersion=36`, `targetSdkVersion=36`; ausentes `SYSTEM_ALERT_WINDOW`, `WRITE_EXTERNAL_STORAGE`, `CAMERA` y `RECORD_AUDIO`.
- Play Console: canal activo, versión `6 (0.1.0)` disponible para testers internos desde 2026-08-31 09:31. Se publicaron las notas de versión sobre OCR/importación y navegación.
- Advertencia no bloqueante: no se adjuntó archivo de desofuscación. No hubo errores ni cambios de compatibilidad respecto a build 5.
- La build 7 accidental se canceló en EAS; no usarla.

Proyecto EAS: `@sdelapenya-apps/eligr` (`aa4c4cf5-bf2f-4e05-959a-3b3ada08830b`). Este PC tiene sesión Expo iniciada como `sdelapenya`.

### AAB anterior (sustituido por build 6)

- Build EAS: `9e73d14f-4e04-44cd-a77a-3cc5f74040b9`
- Archivo local ignorado por Git: `dist/Eligr-0.1.0-build5-production.aab`
- Artefacto EAS: `https://expo.dev/artifacts/eas/wKrC-zApLRgy-IV-Rxzeo5PxW2cuIXBIOSA0na9J4ZA.aab`
- Package / versión: `com.sdelapenya.eligr`, `0.1.0`, `versionCode 5`
- SHA-256 del AAB: `4C849434FA6C4846CDF7CFD2340D155A98351F1652427993E0687427A9172DE4`
- Certificado de subida SHA-256: `52:AB:EE:90:09:18:34:EB:C1:4A:FC:0B:9B:30:81:C4:CD:A7:9E:02:00:59:5A:1D:E6:DF:B5:FE:2A:89:A2:9E`
- Verificación: `bundletool 1.18.1 validate` OK y `jarsigner -verify` OK.
- Manifest: `compileSdkVersion=36`, `targetSdkVersion=36`; ausentes `SYSTEM_ALERT_WINDOW`, `WRITE_EXTERNAL_STORAGE`, `CAMERA` y `RECORD_AUDIO`.
- Antes de generar el AAB pasaron Maestro **12/12**, `npm test`, `npm run typecheck` y `git diff --check`.
- Play Console: versión `Eligr 0.1.0 (5) - prueba interna`, canal activo y estado `Disponible para testers internos`; lista `Internos` seleccionada con 2 usuarios (2026-08-28).
- Play mostró una única advertencia no bloqueante: no se adjuntó archivo de desofuscación. No hubo errores y no se perdió compatibilidad con dispositivos respecto a build 4.

### AAB anterior (sustituido por build 5)

- Build EAS: `507ba8c3-7807-4807-8f6e-dd7420f21b3d`
- Archivo local ignorado por Git: `dist/Eligr-0.1.0-build4-production.aab`
- Package / versión: `com.sdelapenya.eligr`, `0.1.0`, `versionCode 4`
- SHA-256 del AAB: `11ACA72461D64DFDE33DD631F80EC732F20F047BDE36CA0AB21BE23DF4E1046C`
- Certificado de subida SHA-256: `52:AB:EE:90:09:18:34:EB:C1:4A:FC:0B:9B:30:81:C4:CD:A7:9E:02:00:59:5A:1D:E6:DF:B5:FE:2A:89:A2:9E`
- Verificación: `bundletool 1.18.1 validate` OK y `jarsigner -verify` OK.
- Permisos bloqueados/ausentes: `SYSTEM_ALERT_WINDOW`, `WRITE_EXTERNAL_STORAGE`, `CAMERA`, `RECORD_AUDIO`.

El build 4 queda sustituido en el canal interno por build 5.

El build `0.1.0 (3)` queda sustituido por este candidato porque no contiene los últimos ajustes OCR, el asistente guiado y la cobertura E2E final.

El build `0.1.0 (2)` fue técnicamente válido, pero queda obsoleto porque la verificación detectó permisos opcionales de plantilla que no necesita Eligr. No subirlo a Play.

## Opción recomendada (EAS)

En el PC/servidor donde trabajes Eligr:

```bash
cd ~/lab/apps/Eligr   # o el clone de GitHub
npm install
npx eas-cli login
npx eas-cli build:configure   # si pide projectId, aceptar
npx eas-cli credentials -p android   # generar o subir upload keystore
npx eas-cli build --platform android --profile production
```

Cuando el build termine, descarga el `.aab` y súbelo a Play Console → Internal testing.

**Importante:** no uses el keystore de debug para producción. EAS ya generó el keystore de subida; queda guardar una copia segura fuera del repositorio.

## Opción local (keystore + Gradle)

```bash
# Linux
npm run keystore:generate:linux
# o
bash scripts/generate-keystore.sh
```

Luego `android/keystore.properties` (desde `scripts/keystore.properties.example`) y release Gradle. Para Play suele ser más simple EAS.

## Verificación

1. AAB instalable vía Internal Testing con `com.sdelapenya.eligr`
2. Privacy URL abre en el móvil
3. Icono launcher cuadrado / adaptive correcto
