#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${REPO_DIR}"

TESTS=(
  "01|QA-52|Acceso publico a la landing estudiantil|Cesar|tests/qa-52-acceso-publico.test.cjs|Abrir http://127.0.0.1:8765/ sin sesion y verificar que carga sin login."
  "02|QA-53|Navegacion por anclas|Cesar|tests/qa-53-navegacion-anclas.test.cjs|Probar enlaces #formatos, #responsabilidades, #cartas, #ayuda, #guia y retorno."
  "03|QA-54|Listado de F1-F8 (catalogo y vigencia)|Cesar|tests/qa-54-catalogo-formatos.test.cjs|Revisar en #formatos los 8 formularios con version y fecha de referencia."
  "04|QA-55|Descarga de formatos F1-F8|Cesar|tests/qa-55-descarga-formatos.test.cjs|Abrir vista previa de F1-F8 y comprobar enlace Descargar Word."
  "05|QA-56|Formato autocontenido sin Internet|Cesar|tests/qa-56-autocontenido-offline.test.cjs|Abrir procesos.html?crear=1&doc=f1#inscripcion sin trafico externo."
  "06|QA-57|Informacion de requisitos, etapas y plazos|Cesar|tests/qa-57-requisitos-plazos.test.cjs|Revisar plazos, selector de horas por carrera y fecha de actualizacion."
  "07|QA-58|Guia del proceso (inscripcion, proyecto, memoria)|Cesar|tests/qa-58-guia-proceso.test.cjs|Navegar en procesos.html entre #inscripcion, #proyecto y #memoria."
  "08|QA-59|FAQ y contacto oficial|Cesar|tests/qa-59-faq-contacto.test.cjs|Expandir FAQ en #ayuda y confirmar enlaces y datos de la UPS FMO-UES."
  "09|QA-60|Checklist (marcar, desmarcar y limpiar)|Cesar|tests/qa-60-checklist-acciones.test.cjs|Marcar, desmarcar y limpiar marcas en checklist.html."
  "10|QA-61|Conservacion de checklist en sesion|Cesar|tests/qa-61-checklist-persistencia.test.cjs|Marcar casillas, recargar/navegar y abrir sesion nueva."
  "11|QA-62|Impresion y descarga del checklist offline|Cesar|tests/qa-62-checklist-descarga.test.cjs|Probar botones Imprimir/PDF y Descargar checklist HTML."
  "12|QA-63|Catalogo F1-F8 con archivo faltante|Cesar|tests/qa-63-archivo-faltante.test.cjs|Validar aviso de indisponibilidad sin descarga ante formato faltante."
  "13|QA-64|Numeros y comunicaciones oficiales|Cesar|tests/qa-64-numeros-comunicaciones.test.cjs|Verificar correo prosocial.fmo@ues.edu.sv, horario y ausencia de telefono en #ayuda."
  "14|QA-65|Conexion del portal con UPS|Cesar|NO_APLICA|No aplica (descartada por alcance): el portal estudiantil opera sin API."
  "15|QA-66|Diseno adaptable a 360px y teclado|Cesar|tests/qa-66-responsive-teclado.test.cjs|Probar viewport 360x800 sin desborde y navegacion con Tab/Enter."
  "16|QA-67|Impresion y PDF de F1 y checklist|Gerson|tests/qa-67-impresion-pdf.test.cjs|Imprimir/guardar PDF de F1 y checklist manualmente en Chrome y Firefox."
  "17|QA-68|Documentacion visual de interfaces V2|Gerson|tests/qa-68-documentacion-interfaces.test.cjs|Verificar capturas V2 de landing, formatos, guia, FAQ y checklist."
)

usage() {
  cat <<'EOF'
Uso: ./scripts/ejecutar_pruebas.sh [opcion]

Opciones:
  (sin argumentos) | menu   Muestra el menu interactivo con las 17 pruebas (1 al 17).
  1..17                     Ejecuta directamente la prueba por su numero de lista (1 al 17).
  52..68 | qa-XX            Ejecuta la prueba por su ID (ej. 52 o qa-52).
  all | test                Ejecuta toda la suite automatizada (npm test).
  manual                    Ejecuta npm test y levanta el portal en http://127.0.0.1:8765/.
  reporte                   Ejecuta npm test y guarda la salida en ../reportes/ultima_ejecucion_npm_test.txt.
  -h | --help               Muestra esta ayuda.
EOF
}

print_header() {
  local branch commit now
  branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo 'desconocida')"
  commit="$(git rev-parse --short HEAD 2>/dev/null || echo 'desconocido')"
  now="$(date '+%Y-%m-%d %H:%M:%S %Z')"
  echo "============================================================"
  echo "Portal Estudiantil SIGPS — Ejecucion de pruebas"
  echo "Fecha/hora: ${now}"
  echo "Rama/commit: ${branch} (${commit})"
  echo "============================================================"
}

run_by_index() {
  local idx="$((10#$1))"
  local entry="${TESTS[$((idx - 1))]}"
  IFS='|' read -r num id title owner target note <<< "${entry}"

  print_header
  echo "Prueba seleccionada: ${num}. ${id} — ${title}"
  echo "Responsable asignado: ${owner}"
  echo "------------------------------------------------------------"

  if [ "${target}" = "NO_APLICA" ]; then
    echo "Estado: NO APLICA (descartada por alcance del proyecto)"
    echo "Detalle: ${note}"
    return 0
  fi

  node --test "${target}"
  echo ""
  echo "Comprobacion complementaria / manual:"
  echo "  ${note}"
}

show_menu() {
  echo "============================================================"
  echo "  Selector de pruebas — Portal Estudiantil SIGPS (1 al 17)"
  echo "============================================================"
  for entry in "${TESTS[@]}"; do
    IFS='|' read -r num id title owner target _ <<< "${entry}"
    printf "  %2s) %-6s %-46s [%s]\n" "${num}" "${id}" "${title}" "${owner}"
  done
  echo "------------------------------------------------------------"
  echo "   0) Ejecutar TODAS las pruebas automatizadas (npm test)"
  echo "   M) Iniciar servidor local para prueba manual (npm start)"
  echo "   Q) Salir"
  echo "============================================================"
  read -r -p "Elige una opcion (1-17, 0, M, Q): " choice

  case "${choice}" in
    [Qq])
      exit 0
      ;;
    0)
      print_header
      npm test
      ;;
    [Mm])
      exec "$0" manual
      ;;
    *)
      if [[ "${choice}" =~ ^[0-9]+$ ]] && [ "$((10#${choice}))" -ge 1 ] && [ "$((10#${choice}))" -le 17 ]; then
        run_by_index "$((10#${choice}))"
      else
        echo "Opcion no valida: ${choice}" >&2
        exit 1
      fi
      ;;
  esac
}

if ! command -v node >/dev/null 2>&1 || ! command -v npm >/dev/null 2>&1; then
  echo "Error: se requiere Node.js y npm instalados en el sistema." >&2
  exit 1
fi

MODE="${1:-menu}"

case "${MODE}" in
  -h|--help)
    usage
    exit 0
    ;;
  menu)
    show_menu
    ;;
  test|all|0)
    print_header
    npm test
    ;;
  manual)
    print_header
    npm test
    echo ""
    echo "Iniciando servidor local para pruebas manuales en navegador..."
    echo "Rutas principales:"
    echo "  - Landing:   http://127.0.0.1:${PORT:-8765}/"
    echo "  - Formatos:  http://127.0.0.1:${PORT:-8765}/#formatos"
    echo "  - Guia:      http://127.0.0.1:${PORT:-8765}/procesos.html#inscripcion"
    echo "  - Cartas:    http://127.0.0.1:${PORT:-8765}/cartas.html"
    echo "  - Checklist: http://127.0.0.1:${PORT:-8765}/checklist.html"
    echo "  - FAQ:       http://127.0.0.1:${PORT:-8765}/#ayuda"
    echo "Presiona Ctrl+C para detener el servidor."
    npm start
    ;;
  reporte)
    OUT_DIR="${REPO_DIR}/../reportes"
    mkdir -p "${OUT_DIR}"
    OUT_FILE="${OUT_DIR}/ultima_ejecucion_npm_test.txt"
    {
      print_header
      npm test
    } | tee "${OUT_FILE}"
    echo ""
    echo "Salida guardada en: ${OUT_FILE}"
    ;;
  *)
    RAW="${MODE#qa-}"
    RAW="${RAW#QA-}"
    if [[ "${RAW}" =~ ^[0-9]+$ ]]; then
      num="$((10#${RAW}))"
      if [ "${num}" -ge 1 ] && [ "${num}" -le 17 ]; then
        run_by_index "${num}"
        exit 0
      elif [ "${num}" -ge 52 ] && [ "${num}" -le 68 ]; then
        run_by_index "$((num - 51))"
        exit 0
      fi
    fi
    echo "Opcion o numero de prueba no valido: '${MODE}'. Usa 1..17 o 52..68." >&2
    usage
    exit 1
    ;;
esac
