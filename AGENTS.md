# Instrucciones de trabajo — Eligr

## Contexto y handoff

- Antes de trabajar, leer `docs/HANDOFF.md`. Consultar `docs/cursor-handoff.md` solo cuando haga falta el historial detallado.
- Mantener el chat principal centrado en requisitos, decisiones, cambios y resultados; evitar volcar logs extensos si basta un resumen.
- Cuando el contexto acumulado pueda empezar a perjudicar la eficiencia o la fiabilidad, avisar al usuario de forma proactiva y preparar primero un handoff autosuficiente.
- El handoff debe dejar: estado real, decisiones tomadas, archivos cambiados, verificaciones ejecutadas, trabajo pendiente y siguiente paso exacto. También debe mencionar cambios locales sin commit y cualquier dato que solo exista fuera de Git.
- Una vez verificado el handoff, recomendar abrir una tarea/chat nuevo. En Codex CLI se puede usar `/compact` si se quiere continuar conservando un resumen, o `/clear`/`/new` para empezar un chat limpio. En la app de escritorio, abrir una tarea nueva.
- No recomendar borrar una conversación como método para recuperar cuota: borrar sirve para eliminar el historial, no para deshacer el uso ya consumido. Archivar o conservar la tarea anterior permite consultarla si hiciera falta.
- El nuevo chat debe poder continuar leyendo `AGENTS.md`, `docs/HANDOFF.md`, el estado de Git y los documentos enlazados, sin depender de recordar la conversación anterior.

## Git y coordinación

- No hacer commit ni push salvo petición explícita del usuario.
- Preservar cambios ajenos o preexistentes y documentarlos en el handoff.
- Antes de cambiar de agente o de chat, dejar claro qué está verificado y qué no.
