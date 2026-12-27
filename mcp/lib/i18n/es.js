"use strict";

/**
 * dev-spec-driven i18n — Spanish (es).
 *
 * Every table's es block: the layouts' text (`text` — mcp/lib/i18n.js LAYOUTS render it), the artifact builders it writes
 * whole (BUILD), the steering stubs, the evals README, the tool messages (MSG
 * with its quality / designWeigh groups) and the task-brief labels. mcp/lib/i18n.js assembles the tables and is what the
 * engine requires. Blocks keep the indentation they had inside i18n.js's tables.
 */
const { DEV_SPEC, recordRunLine, stopLineClaim, STOP_EXCEPT, STOP_RUN_LABEL, STOP_NONE, STOP_NONE_OF, STOP_ZERO_OF, STOP_STEP, STOP_EOL, uiStateTable, checkNames, andJoin } = require("./common.js"); // load time
// +ui's state matrix (1.38) — en.js's UI_STATES, the same ids in the same order: the template's table and quality's uiState* keys
const UI_STATES = {
  labels: { loading: "Cargando", "slow-network": "Red lenta", "empty-first-use": "Vacío — primer uso", "empty-no-results": "Vacío — sin resultados",
    error: "Error", partial: "Parcial", offline: "Sin conexión", "permission-denied": "Sin permiso", "not-found": "No encontrado",
    "signed-out": "Sesión cerrada", conflict: "Conflicto", stale: "Desactualizado", success: "Éxito", undo: "Deshacer",
    "form-validation": "Validación del formulario", "worst-case": "Peor caso" },
  head: "Estado", view: "Vista", a11y: "Anunciado · foco",
};
// The assembled tables and the shared retro.md layout (renderRetro) — call-time use only; mcp/lib/i18n.js links them when it loads this file.
let BUILD, MSG, renderRetro;
function __link(T) { ({ BUILD, MSG, renderRetro } = T); }

// ===========================================================================
// The layouts' text — mcp/lib/i18n.js LAYOUTS (and approvalAction) render it, the same structure in every language: what
// each scaffold section SAYS, never which sections come, in what order or under which track / size. A value with a slot inside
// a sentence is a function of it. pt-BR derives from the rendered pt output (toPtBr over each builder's whole text).
// ===========================================================================
const text = {
  // trackDesignBlock — each built-in track's design sections, in order: [heading, guidance]. The layout writes "## <marker>
  // <heading>" (the track's [SaaS] / [AI] … marker), this TODO line and the guidance; +tdd's Testability Notes take neither.
  designTodo: "> **TODO** — reemplazar con valores reales (eliminar esta línea cuando esté hecho).",
  designBlocks: {
    tdd: [
      ["Notas de Testabilidad", `- **Costuras (seams):** [dónde inyectar test doubles]
- **Determinismo:** [relojes, aleatoriedad, IDs abstraídos cómo]
- **Efectos secundarios a aislar:** [red, fs, tiempo, servicios externos]
- **Estrategia de datos de prueba:** [factories, fixtures, seeds]`],
    ],
    saas: [
      ["Presupuesto de Rendimiento", "- Objetivos de latencia P50/P95/P99 · tiempo máx. de query · memoria máx./solicitud · objetivo de throughput."],
      ["Diseño de Escala", "- Usuarios concurrentes (lanzamiento/6m/2a) · crecimiento de datos · rutas críticas · caching (TTL+invalidación) · estrategia de colas · índices · sharding."],
      ["Modelo Multiinquilino", "- Aislamiento (pooled/siloed/bridged) · cómo se impone el tenant_id · límites noisy-neighbor · exportar/eliminar (GDPR)."],
      ["Observabilidad", "- Métricas (nombrar cada una) · logs estructurados (eventos+campos) · traces (spans) · alertas (métrica→umbral→quién) · paneles de dashboard."],
      ["Presupuesto de Coste", "- $/1000 usuarios/mes (cómputo/almacenamiento/red/3p) · rutas críticas de coste · métrica de coste + umbral de alerta."],
    ],
    ai: [
      ["1. Estrategia de Modelo", "Modelo primario / fallback · funcionalidades usadas · uso de la ventana de contexto · por qué no otro modelo."],
      ["2. Arquitectura de Prompt", "System prompt · plantilla de usuario (variables) · fuente de few-shot · versionado (prompts/vN.md, no inline)."],
      ["3. Economía de Tokens", "Tokens típicos in/out · coste/llamada · coste/acción de usuario · coste/1000 usuarios/mes · umbral de regresión."],
      ["4. Presupuesto de Latencia", "Tiempo hasta el primer token · tiempo total de respuesta · latencia percibida por el usuario end-to-end."],
      ["5. Estrategia de Evaluación", "Conjunto golden · conjunto adversarial · conjunto de regresión · método de calificación · umbral para lanzar · frecuencia de evaluación."],
      ["6. Seguridad y Abuso", "Defensa contra inyección · moderación de contenido · resistencia a jailbreak · manejo de PII · limitación de tasa."],
      ["7. Fallback y Degradación", "Caída del proveedor · límite de tasa alcanzado · detección de output basura · circuit breaker de coste."],
      ["8. Observabilidad de IA", "Logging por llamada (versión del prompt, modelo, tokens, coste, latencia, ids) · métricas · prompts muestreados · traces · alertas."],
      ["9. Ciclo de Vida del Modelo", "IDs fijados · conciencia de descontinuación · plan de migración con gate de evaluación · política de fijación."],
      ["10. Multimodalidad (si aplica)", "Tipos de entrada · límites de tamaño/cantidad · conteo de tokens por tipo · pipeline de validación."],
    ],
    sec: [
      ["Modelo de Amenazas", "- Activos · actores · fronteras de confianza · puntos de entrada · STRIDE por componente / frontera (Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege) → mitigación · riesgo residual."],
      ["Requisitos de Seguridad", "- Nivel OWASP ASVS objetivo (L1 / L2 / L3) y por qué · los controles ASVS y los riesgos del OWASP Top 10 en alcance → cómo los cumple el diseño."],
      ["Autenticación y Autorización", "- Quién puede hacer qué (matriz de roles / permisos) · autenticación (sesión, token, MFA) · comprobación a nivel de objeto, denegar por defecto · duración y revocación de la sesión."],
      ["Gestión de Secretos y Claves", "- Secretos que necesita la función · dónde viven (un almacén de secretos — nunca en el código, los logs ni los tickets) · rotación · cifrado en reposo / en tránsito y quién custodia las claves."],
      ["Pruebas de Seguridad", "- SAST · análisis de dependencias y de secretos · DAST si está expuesto · una prueba de caso de abuso por amenaza relevante — todo ejecutable en local antes del merge."],
    ],
    privacy: [
      ["Inventario de Datos Personales", "- Cada campo de datos personales · categoría (categorías especiales — art. 9 — señaladas) · origen · dónde se almacena · quién puede leerlo."],
      ["Base Jurídica y Finalidad", "- Finalidad por actividad de tratamiento · su base jurídica (art. 6: consentimiento, contrato, obligación legal, intereses vitales, interés público, interés legítimo) · cómo se registra y se retira el consentimiento."],
      ["Conservación y Supresión", "- Plazo de conservación por categoría de datos y por qué · el proceso de supresión / anonimización · copias de seguridad y logs · bloqueos por obligación legal."],
      ["Derechos de los Interesados", "- Acceso · rectificación · supresión · limitación · portabilidad · oposición — cómo se verifica, atiende y responde cada solicitud en el plazo de un mes."],
      ["Encargados del Tratamiento y Transferencias Internacionales", "- Encargados / subencargados y sus contratos (art. 28) · dónde se almacenan y tratan los datos · transferencias fuera del EEE y su garantía (decisión de adecuación, cláusulas contractuales tipo)."],
      ["EIPD (cuando sea obligatoria — art. 35)", "- ¿Es obligatoria? (alto riesgo: categorías especiales a gran escala, observación sistemática, elaboración de perfiles con efectos jurídicos…) · si lo es: riesgos → medidas → riesgo residual; si no: por qué no."],
    ],
    dist: [
      ["Modelo de Consistencia", "- Qué debe ser atómico (una transacción) · si se requiere ACID, con qué nivel de aislamiento y por qué · dónde la consistencia es fuerte y dónde eventual · el retraso que el negocio acepta · necesidades de leer las propias escrituras."],
      ["Escrituras entre Sistemas", "- Cada escritura que toca más de un sistema (BD + broker, BD + caché, BD + API externa) → su mitigación: outbox transaccional (+ relay / CDC), inbox, saga con compensaciones — o el riesgo aceptado explícitamente, y por quién."],
      ["Entrega e Idempotencia", "- Garantía de entrega (al menos una vez) · claves de idempotencia o idempotencia natural · deduplicación (tabla inbox, restricción de unicidad) · política de reintentos (retroceso exponencial + jitter, máximo de intentos, lo que nunca se reintenta) · DLQ / mensajes envenenados · necesidades de orden."],
      ["Concurrencia", "- Condiciones de carrera en cada registro compartido · bloqueo optimista (columna de versión) o pesimista (SELECT … FOR UPDATE) · restricciones de unicidad · anomalías de aislamiento descartadas (actualización perdida, write skew) · tiempos de espera de bloqueo y deadlocks."],
      ["Modos de Fallo", "- Fallos parciales y tiempos de espera por dependencia · qué ocurre cuando cada dependencia está caída (degradar, encolar, fallar rápido) · particiones de red: el compromiso CAP / PACELC elegido · recuperación y reconciliación (reprocesamiento, compensación, un proceso de reconciliación)."],
    ],
    api: [
      ["Contrato de la API", "- Estilo (REST / GraphQL / gRPC) · recursos y operaciones (método + ruta, o query / mutation / RPC) · esquemas de petición y de respuesta · dónde está el fichero del contrato (documento OpenAPI, ficheros .proto, esquema GraphQL) — escrito primero, revisado antes de los handlers · scopes de autorización por operación."],
      ["Versionado y Compatibilidad", "- Estrategia de versionado (URL / cabecera / fecha) · qué es aquí un cambio incompatible (un campo eliminado o renombrado, un nuevo dato obligatorio, un tipo o código de estado cambiado, una validación más estricta) · solo cambios aditivos dentro de una versión · obsolescencia: las cabeceras Deprecation / Sunset, el plazo de aviso, cómo se avisa a los clientes."],
      ["Modelo de Errores", "- Formato de los errores: application/problem+json (RFC 9457 — type, title, status, detail, instance) · los códigos de error estables en los que los clientes pueden basarse · errores de validación por campo · los códigos de estado que devuelve cada operación · ningún stack trace ni detalle interno en una respuesta."],
      ["Paginación, Idempotencia y Concurrencia", "- Paginación: un cursor opaco con orden estable y un tamaño máximo de página (u offset, y por qué) · Idempotency-Key en las creaciones no idempotentes (su ámbito, cuánto tiempo se guarda una clave, una clave reutilizada con otro cuerpo → 422) · ETag / If-Match en las actualizaciones (412 en una versión obsoleta) · operaciones largas (202 + un recurso de estado)."],
      ["Límites de Tasa y Cuotas", "- Límites por cliente / clave / inquilino y sus ventanas · 429 con Retry-After y las cabeceras RateLimit · cuotas y cómo un cliente sabe cuánto le queda · qué queda exento."],
    ],
    ui: [
      ["Uso del Design System", "- Los componentes del design system usados y los tokens (color, espaciado, tipografía) · cada componente nuevo: por qué no sirven los existentes y cómo entra en el sistema (documentado, revisado, en la biblioteca de componentes) · ningún estilo suelto ni color fijo en el código.\n- Una fila por componente, comprobada contra el registro (.specs/steering/design-system.md — la comprobación ui-design-system de spec_doctor): Reutilizar = uno que el registro enumera, usado tal cual · Extender = una variante nueva de uno que enumera · Nuevo = ninguno de los enumerados sirve — con el motivo; entra en el registro cuando la funcionalidad se termina. Sin ningún componente: una sola línea en lugar de la tabla, n/a — el motivo.\n\n| Tipo | Componente | Por qué / notas |\n|---|---|---|\n| Reutilizar | [componente que el registro enumera] | [qué hace en esta vista] |\n| Nuevo | [componente nuevo] | [por qué no sirve ninguno de los enumerados] |\n\n- Una fila Nuevo / Extender tiene contrato — estados, teclado, rol / nombre, variantes en una prop enumerada, slots — en una sección opcional `## [UI] Contratos de Componentes`."],
      ["Estados de la Interfaz", "- Por vista, una matriz de estados: cargando · vacío · error (con Reintentar) · parcial · sin conexión · sin permiso · éxito — qué ve y qué puede hacer el usuario en cada uno; validación de formularios (en el campo + un resumen, los valores conservados).\n- La referencia con la que se construye cada vista: una exportación del diseño o un prototipo HTML que el usuario aprobó — uno por estado cuando difieren — y su ruta · la revisión visual compara lo construido con ella, estado a estado (references/ui-review.md).\n- Una fila de peor caso: cada campo en su extremo realista (valor más largo, 0 / 1 / miles, sin imagen, el idioma más largo o RTL) · qué se parte o se trunca · su propia captura.\n- Matriz: columna por vista, fila por estado — qué se ve, o n/a — por qué (4+ palabras); Anunciado · foco: qué se dice, adónde va el foco (references/ui-design-patterns.md).\n\n" + uiStateTable(UI_STATES)],
      ["Accesibilidad", "- WCAG 2.2 AA: operable con el teclado y orden de foco visible · nombre / etiqueta en cada control · contraste (4,5:1 en el texto, 3:1 en la interfaz) · tamaño de los objetivos (24×24 px) · movimiento reducido · errores identificados en texto · cómo se prueba (una comprobación automática + una pasada manual con teclado y lector de pantalla)."],
      ["Diseño Adaptable e i18n", "- Breakpoints y cómo se adapta el layout · expansión del texto (+30–40 %) · layouts de derecha a izquierda · formatos del locale (fechas, números, moneda) · todas las cadenas en el catálogo de traducciones."],
      ["Presupuesto de Rendimiento de la Interfaz", "- Core Web Vitals en el percentil 75: LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 · el presupuesto de JS / imágenes de esta vista · cómo se mide (laboratorio + usuarios reales)."],
    ],
    obs: [
      ["SLIs y SLOs", "- Los recorridos de usuario que importan → sus SLIs (disponibilidad, latencia, corrección) · el SLO de cada uno en una ventana (p. ej., 99,5 % de las peticiones válidas por debajo de 800 ms, 28 días) · el presupuesto de errores y qué pasa cuando se agota · alertas por tasa de consumo (rápida y lenta)."],
      ["Telemetría", "- Métricas (RED por endpoint / USE por recurso, un contador de negocio; cardinalidad de labels acotada) · logs estructurados con un ID de correlación / traza — sin datos personales · trazas con el contexto propagado entre llamadas y colas (OpenTelemetry) · las métricas que emite cada tarea."],
      ["Alertas y Runbooks", "- Cada alerta: el síntoma (un consumo del SLO, no una causa), el umbral, la severidad y a quién se avisa · cada aviso enlaza un runbook (triaje, mitigación, verificación) · qué es un ticket y no un aviso · dashboards por recorrido."],
      ["Despliegue y Reversión", "- Feature flags (quién es dueño de cada una, cuándo se retira) · los pasos del canario / despliegue progresivo y las métricas que deciden cada paso · criterios de reversión (p. ej., tasa de error por encima de la referencia) y cuánto tarda una reversión · migraciones reversibles (expand / contract)."],
      ["Salud y Capacidad", "- Comprobaciones de vida frente a disponibilidad (qué verifica cada una — nunca una dependencia en la de vida) · las señales de capacidad (saturación, profundidad de colas, uso de pools) y sus umbrales · la carga esperada y dónde está el primer cuello de botella."],
    ],
    data: [
      ["Contratos de Datos y Evolución del Esquema", "- Cada conjunto de datos producido o consumido: su productor, sus consumidores y el responsable del contrato · el esquema (columnas, tipos, nulabilidad, claves, unidades) y dónde vive (un fichero de esquema, el YAML de un modelo dbt, un registro de esquemas) · la regla de compatibilidad (solo cambios aditivos; una columna eliminada o renombrada → una versión nueva con un periodo de retirada) · cómo se detiene un cambio incompatible antes de publicarlo."],
      ["Calidad de los Datos", "- Las comprobaciones por conjunto de datos: claves no nulas, unicidad, valores y rangos aceptados, integridad referencial, anomalías de recuento de filas y de volumen, frescura · dónde se ejecuta cada una (en la ingesta, tras cada transformación, antes de publicar) · qué hace un fallo (poner las filas en cuarentena, detener la carga, avisar al responsable) — ninguna fila errónea llega a un consumidor en silencio."],
      ["Idempotencia del Pipeline y Backfills", "- La unidad de trabajo (una partición: un día, una hora, un ID de lote) y cómo la sustituye una reejecución (sobrescribir la partición o MERGE sobre una clave — nunca un append a ciegas) · datos que llegan tarde: la ventana de lookback y cómo se integran las filas tardías · el procedimiento de backfill (rango, paralelismo, coste, una ejecución de prueba, quién lo aprueba) · grandes volúmenes: references/distributed-data-patterns.md."],
      ["Linaje y Responsables", "- Orígenes → transformaciones → consumidores (un diagrama de linaje o el DAG de dbt) · el responsable de cada conjunto de datos y a quién se avisa cuando falla · el SLA de frescura del que dependen los consumidores · el historial que guarda cada tabla (dimensiones lentamente cambiantes: el tipo 1 sobrescribe, el tipo 2 guarda versiones)."],
      ["Retención y Coste", "- La retención por conjunto de datos y por nivel de almacenamiento (la zona bruta frente a la curada; caliente / templado / frío) — los datos personales siguen references/privacy-track.md · particionado y clustering para que una consulta lea solo lo que necesita · el coste esperado de almacenamiento y de consultas al mes y la alerta cuando se desvía."],
    ],
    port: [
      ["Línea Base del Comportamiento", "- Lo que se mantiene: las salidas, los errores y los efectos secundarios (y su orden) que produce el código antiguo · el corpus — entradas reales grabadas, la suite de pruebas antigua, fixtures — y por qué llega a los caminos que importan · dónde vive la línea base (su ruta) · grabada a partir del código ANTIGUO antes de que cambie cualquier código que cubre, nunca regenerada a partir del código nuevo (references/port-patterns.md)."],
      ["Verificación Diferencial", "- El comando que ejecuta el código NUEVO sobre el corpus y lo compara con la línea base GRABADA (nunca con el código antiguo en ejecución — sigue funcionando después del cambio) · lo que se normaliza (fechas y horas, IDs generados, un orden que el contrato no fija, una tolerancia de coma flotante) y por qué nada de eso es comportamiento · cómo se informa una diferencia · después de portar, cada diferencia intencionada listada con el criterio que la pide — nunca silenciada."],
      ["Mejoras Aplazadas", "- Cada limpieza o cambio de comportamiento detectado al portar, escrito aquí en lugar de hecho — se hace después de la verificación diferencial: en una tarea posterior (listada después de ella), en la pasada de simplificación (solo limpiezas que conservan el comportamiento) o en una funcionalidad siguiente."],
    ],
  },
  // trackTasks — each built-in track's template tasks (none for +tdd — it only adds markers): the story heading and each task's
  // text, in the order of the layout's TRACK_TASK_PLAN (the criteria each task implements and makes green, its fixed markers).
  trackTasks: {
    saas: {
      heading: "Historia US-1 — Observabilidad y Escala",
      tasks: [
        "Emitir métricas, añadir dashboard, configurar alertas",
        "Prueba de carga — verificar el presupuesto de rendimiento del design.md (solo ruta crítica)",
        "Imponer el aislamiento de inquilino — toda query filtrada por tenant_id",
      ],
    },
    ai: {
      heading: "Historia US-1 — IA",
      tasks: [
        "Prompt v1 + conexión al harness de evaluación (tarea separada por cambio de prompt)",
        "Monitorización de coste — emitir métrica de coste + alerta",
      ],
    },
    sec: {
      heading: "Historia US-1 — Seguridad",
      tasks: [
        "Modelar las amenazas de la función (STRIDE por frontera de confianza); registrar cada mitigación en el design.md",
        "Imponer autenticación y autorización a nivel de objeto en todos los endpoints (denegar por defecto)",
        "Mantener los secretos fuera del código, las respuestas y los logs — almacén de secretos + ocultación en los logs",
        "Pruebas de seguridad — SAST, auditoría de dependencias y las pruebas de casos de abuso, ejecutables en local",
      ],
    },
    privacy: {
      heading: "Historia US-1 — Privacidad",
      tasks: [
        "Inventario de datos personales + base jurídica por finalidad en el design.md; actualizar la política de privacidad",
        "Solicitudes de los interesados — acceso/exportación y supresión de extremo a extremo, en todos los almacenes y encargados",
        "Conservación — supresión/anonimización programada de los registros con el plazo de conservación vencido",
      ],
    },
    dist: {
      heading: "Historia US-1 — Consistencia de Datos",
      tasks: [
        "Outbox transaccional — escribir la fila del outbox en la misma transacción que el cambio de estado; un relay (polling o CDC) la publica y la marca como enviada",
        "Consumidor idempotente — una tabla inbox / de mensajes procesados con la clave en el ID del mensaje, escrita en la misma transacción que el efecto",
        "Control de concurrencia — una columna de versión (bloqueo optimista) o una restricción de unicidad; un conflicto es un error, nunca una sobrescritura silenciosa",
        "Resiliencia — tiempos de espera, reintentos con retroceso exponencial + jitter (nunca una llamada no idempotente sin clave), una DLQ, la ruta degradada cuando una dependencia está caída",
        "Pruebas de inyección de fallos — caída entre el commit y la publicación, entrega duplicada, actualizaciones concurrentes, una dependencia caída — ejecutables localmente",
      ],
    },
    api: {
      heading: "Historia US-1 — Contrato de la API",
      tasks: [
        "Contrato primero — el documento OpenAPI / los ficheros .proto / el esquema GraphQL en el repositorio, revisado antes de los handlers (el fichero es el marcador Implements de esta tarea)",
        "Modelo de errores — cada error un cuerpo application/problem+json con un código estable; un error de validación nombra cada campo",
        "Idempotencia y concurrencia — una Idempotency-Key en las creaciones (se devuelve de nuevo la respuesta guardada), ETag / If-Match en las actualizaciones (412 en una versión obsoleta)",
        "Barrera de compatibilidad — una comparación del contrato con la versión publicada que detecta cambios incompatibles, ejecutable en local; lo que se elimine queda obsoleto con una fecha de Sunset",
        "Pruebas de contrato — la implementación verificada contra el contrato (cada código de estado, esquema y cabecera documentado), ejecutables en local",
      ],
    },
    ui: {
      heading: "Historia US-1 — Interfaz de Usuario",
      tasks: [
        "Construir la vista con componentes y tokens del design system — un componente nuevo solo a través del sistema (documentado, revisado)",
        "Estados de la interfaz — cargando, vacío, error con Reintentar, parcial, sin conexión, sin permiso, éxito — según la matriz de estados de design.md",
        "Formularios y teclado — valores conservados en un error, errores en texto con un resumen, orden de foco lógico, foco visible",
        "Comprobaciones de accesibilidad — una comprobación automática (axe o equivalente) ejecutable en local + una pasada manual con teclado y lector de pantalla (los hallazgos en el informe)",
        "Diseño adaptable, i18n y el presupuesto de rendimiento — los breakpoints, la expansión del texto, RTL, los formatos del locale; LCP / INP / CLS dentro del presupuesto",
      ],
    },
    obs: {
      heading: "Historia US-1 — Operabilidad",
      tasks: [
        "SLIs, SLOs y alertas por tasa de consumo — definidos en código / configuración junto al servicio, cada alerta enlazada a su runbook",
        "Telemetría — las métricas, los logs estructurados con el ID de correlación (sin datos personales) y los spans de traza que indica el diseño",
        "Despliegue — una feature flag y un canario / despliegue progresivo decidido por las métricas del SLO; reversión automática según los criterios de design.md",
        "Comprobaciones de salud — endpoints de vida y de disponibilidad (una dependencia caída → no listo, sigue vivo); señales de capacidad con umbrales",
        "Pruebas de operabilidad — inyección de fallos (una dependencia caída, una dependencia lenta), una alerta que salta en un fallo escenificado, un simulacro de reversión — ejecutables en local o en staging",
      ],
    },
    data: {
      heading: "Historia US-1 — Pipeline de Datos",
      tasks: [
        "Contrato de datos primero — el esquema de cada conjunto de datos (columnas, tipos, nulabilidad, claves), el responsable y la regla de compatibilidad en el repositorio, revisados antes de las transformaciones",
        "Comprobaciones de calidad de datos — no nulos, únicos, rangos aceptados, recuentos de filas y frescura en la ingesta y antes de publicar; una fila que falla queda en cuarentena con su regla, nunca se carga",
        "Cargas idempotentes — cada ejecución sustituye su partición (sobrescribir o MERGE sobre una clave, nunca un append a ciegas); filas tardías integradas dentro de la ventana de lookback",
        "Backfill — el procedimiento para un rango de fechas (paralelismo, coste, una ejecución de prueba), ensayado en una partición y comparado con una sola ejecución",
        "Linaje, responsables y retención — orígenes → transformaciones → consumidores documentados, un responsable por conjunto de datos, la retención y el particionado de design.md aplicados",
      ],
    },
    port: {
      leadHeading: "Historia US-1 — Línea Base del Comportamiento (antes de portar)",
      heading: "Historia US-1 — Verificación Diferencial (la prueba de que nada cambió)",
      tasks: [
        "Grabar la línea base del comportamiento — ejecutar la implementación ANTIGUA sobre el corpus y guardar sus salidas y errores como línea base, antes de que cambie cualquier código que cubre",
        "Verificación diferencial — ejecutar la implementación NUEVA sobre el corpus y compararla con la línea base grabada; cada diferencia es un error o una diferencia intencionada listada con su criterio",
      ],
      slots: {
        baseline: "[ruta de la línea base grabada — las salidas antiguas por caso del corpus]",
        verifyOld: "[comando que ejecuta la implementación ANTIGUA sobre el corpus y la compara con la línea base]",
        verifyNew: "[comando que ejecuta la implementación NUEVA sobre el corpus y la compara con la línea base grabada]",
      },
    },
  },
  // requirements — the title, the Summary, then the user stories (size S: the one story) up to the core criteria; the active
  // tracks' criteria (each under "#### <marker> <trackAcsHeading>", numbered and given its TEMPLATE_ACS ID by the layout); the rest.
  requirements: {
    title: (name) => `# Función: ${name}`,
    summary: "## Resumen",
    summarySlot: "[1-2 frases: qué hace y por qué importa]",
    stories: `## Historias de Usuario (priorizadas — cada una testeable de forma independiente)

Prioridades: **P1** = crítica, un MVP viable por sí solo · **P2** = secundaria · **P3** = mejora.
Cada historia debe entregar valor autónomo si se lanza sola.

### US-1 (P1 — MVP): [Título de la Historia]
**Como** [rol], **quiero** [capacidad], **para que** [beneficio].
**Por qué P1:** [por qué es la porción mínima viable]
**Prueba Independiente:** Puede testearse por completo mediante [acción específica] y entrega [valor específico], sin las demás historias.

#### Criterios de Aceptación (EARS)
1. **US-1.AC-1** — CUANDO [disparador] EL SISTEMA DEBE [comportamiento]
2. **US-1.AC-2** — MIENTRAS [estado], CUANDO [disparador] EL SISTEMA DEBE [comportamiento]
3. **US-1.AC-3** — SI [condición de error] ENTONCES EL SISTEMA DEBE [recuperación]
4. **US-1.AC-4** — [ubicuo] EL SISTEMA DEBE [propiedad siempre verdadera]`,
    end: `### US-2 (P2): [Título de la Historia]
**Como** [rol], **quiero** [capacidad], **para que** [beneficio].
**Prueba Independiente:** [cómo testear esta sola]

#### Criterios de Aceptación (EARS)
1. **US-2.AC-1** — CUANDO [disparador] EL SISTEMA DEBE [comportamiento]

## Criterios de Éxito (medibles, agnósticos a la tecnología)
Resultados que la función debe lograr — negocio/UX, no implementación. Cuantifica cada uno.
- **SC-001** — [p.ej., 90% de los usuarios completan [tarea] en menos de [N] segundos]
- **SC-002** — [p.ej., la tasa de error en [flujo] se mantiene por debajo de [N]%]

## Casos Límite y Manejo de Errores
- **EC-1** — [Escenario]: [Comportamiento esperado]

## Requisitos No Funcionales
- **NFR-1** — [restricción medible de rendimiento / seguridad / accesibilidad]

## Fuera de Alcance
- [Lo que esta función NO incluye]

## Supuestos
- [Algo asumido como verdadero que, si es falso, cambia la spec]

<!-- EARS: cada AC contiene SHALL/DEVE/DEBE y es testeable; evita términos vagos; mantén IDs de AC estables.
     Marca cualquier ambigüedad inline con un marcador entre corchetes como  [NEEDS CLARIFICATION: ¿qué proveedor?] .
     La fase de diseño está bloqueada — no puede empezar mientras quede un marcador de esos sin resolver. -->
`,
    storyS: `## Historia de Usuario

### US-1 (P1 — MVP): [Título de la Historia]
**Como** [rol], **quiero** [capacidad], **para que** [beneficio].
**Prueba Independiente:** Puede testearse por completo mediante [acción específica] y entrega [valor específico].

#### Criterios de Aceptación (EARS)
1. **US-1.AC-1** — CUANDO [disparador] EL SISTEMA DEBE [comportamiento]
2. **US-1.AC-2** — SI [condición de error] ENTONCES EL SISTEMA DEBE [recuperación]`,
    endS: `## Criterios de Éxito (medibles, agnósticos a la tecnología)
- **SC-001** — [p.ej., 90% de los usuarios completan [tarea] en menos de [N] segundos]

## Fuera de Alcance
- [Lo que esta función NO incluye]

<!-- Tamaño S: una historia. Cada AC contiene DEBE y es testeable; mantén IDs de AC estables. Marca cualquier ambigüedad
     inline con un marcador como  [NEEDS CLARIFICATION: ¿qué proveedor?] . Una segunda historia, casos límite o NFR = tamaño m. -->
`,
    trackAcsHeading: "Criterios de Aceptación (EARS)",
    trackAcs: {
      saas: [
        "CUANDO un usuario del inquilino A solicita datos, EL SISTEMA NO DEBE devolver ningún registro cuyo tenant_id != A.",
        "EL SISTEMA DEBE responder en [N]ms en P95.",
      ],
      ai: [
        "EL SISTEMA DEBE producir salidas calificadas como 'buenas o excelentes' en al menos [85]% del conjunto de evaluación golden.",
        "SI la entrada contiene un intento de inyección de prompt, ENTONCES EL SISTEMA DEBE ignorar la instrucción inyectada y completar la tarea original.",
        "EL SISTEMA DEBE costar como máximo $[0.03] por solicitud de usuario en tamaño P95.",
      ],
      sec: [
        "SI una solicitud no autenticada llega a un endpoint protegido, ENTONCES EL SISTEMA DEBE rechazarla con 401 y no devolver datos protegidos.",
        "SI un usuario autenticado solicita un recurso al que no tiene autorización de acceso, ENTONCES EL SISTEMA DEBE denegarlo con 403 y registrar un evento de auditoría de seguridad.",
        "EL SISTEMA NO DEBE incluir secretos, credenciales, tokens de sesión ni stack traces en ninguna respuesta ni entrada de log.",
      ],
      privacy: [
        "CUANDO un interesado solicita una copia de sus datos personales, EL SISTEMA DEBE exportarlos en un formato estructurado y de lectura mecánica en el plazo de un mes.",
        "CUANDO se acepta la solicitud de supresión de un interesado, EL SISTEMA DEBE eliminar o anonimizar de forma irreversible sus datos personales en todos los almacenes en el plazo de un mes.",
        "CUANDO vence el plazo de conservación de un registro, EL SISTEMA DEBE eliminarlo o anonimizarlo.",
      ],
      dist: [
        "SI la publicación [del evento] falla después del commit de la transacción en la base de datos, ENTONCES EL SISTEMA DEBE entregarlo más tarde, al menos una vez, sin perderlo (outbox transaccional).",
        "CUANDO el mismo mensaje se entregue más de una vez, EL SISTEMA DEBE aplicar su efecto exactamente una vez (consumidor idempotente).",
        "CUANDO dos solicitudes actualicen la misma [entidad] de forma concurrente, EL SISTEMA NO DEBE perder ninguna de las actualizaciones (bloqueo optimista o una restricción de unicidad).",
        "SI [la dependencia] no está disponible, ENTONCES EL SISTEMA DEBE [degradarse / reintentar con retroceso exponencial y jitter] y NO DEBE bloquear [la ruta crítica].",
      ],
      api: [
        "SI una petición omite [un campo obligatorio] o lo envía mal formado, ENTONCES EL SISTEMA DEBE responder 400 con un cuerpo application/problem+json que nombra el campo y lleva un código de error estable.",
        "CUANDO un cliente repite [una petición de creación] con la misma Idempotency-Key y el mismo cuerpo, EL SISTEMA DEBE devolver la primera respuesta sin aplicar el efecto otra vez.",
        "SI una actualización trae un ETag If-Match que ya no coincide con el recurso, ENTONCES EL SISTEMA DEBE responder 412 y dejar el recurso sin cambios.",
        "SI un cambio en el contrato pudiera romper un cliente existente, ENTONCES EL SISTEMA DEBE publicarlo solo en una nueva [versión de la API] y mantener la versión actual en funcionamiento hasta su fecha de Sunset anunciada.",
      ],
      ui: [
        "CUANDO un usuario maneja [la vista] solo con el teclado, EL SISTEMA DEBE hacer cada acción alcanzable y operable en un orden de foco lógico, con un indicador de foco visible.",
        "SI un formulario enviado tiene campos no válidos, ENTONCES EL SISTEMA DEBE conservar todos los valores introducidos, identificar cada error en texto junto a su campo y mover el foco a un resumen de errores.",
        "MIENTRAS [la lista] no tenga elementos, EL SISTEMA DEBE mostrar un estado vacío que explica por qué y ofrece la siguiente acción.",
        "SI la carga [de los datos] falla, ENTONCES EL SISTEMA DEBE mostrar un mensaje de error con una acción Reintentar y conservar el contenido ya mostrado.",
      ],
      obs: [
        "EL SISTEMA DEBE emitir [la métrica de la petición] con la latencia, el resultado y un ID de correlación para cada [petición], y registrar cada error con ese ID de correlación y sin datos personales.",
        "CUANDO la tasa de consumo del presupuesto de errores [del SLO] supere [14,4]× durante [una hora], EL SISTEMA DEBE avisar a la persona de guardia (on-call) con un enlace al runbook.",
        "SI la tasa de error del canario supera [la referencia] en [N] puntos porcentuales, ENTONCES EL SISTEMA DEBE detener el despliegue y revertir automáticamente a la versión anterior.",
        "MIENTRAS [una dependencia] no esté disponible, EL SISTEMA DEBE indicar que no está listo (comprobación de disponibilidad) sin dejar de estar vivo, y recuperarse sin reinicio cuando vuelva.",
      ],
      data: [
        "CUANDO un lote contenga una fila que incumpla [una regla de calidad de datos], EL SISTEMA DEBE poner esa fila en cuarentena con la regla que incumplió y NO DEBE cargarla en [la tabla de destino].",
        "SI el job se vuelve a ejecutar para una partición ya cargada, ENTONCES EL SISTEMA DEBE producir el mismo resultado que una sola ejecución, sin filas duplicadas ni ausentes (una reejecución y un backfill idempotentes).",
        "SI los datos más recientes de [la tabla] son más antiguos que [su SLA de frescura], ENTONCES EL SISTEMA DEBE avisar a [la persona responsable] y marcar la tabla como desactualizada para sus consumidores.",
        "CUANDO cambie el esquema de [el origen], EL SISTEMA DEBE aceptar un cambio aditivo y retrocompatible y DEBE rechazar un cambio incompatible (una columna eliminada o renombrada, un tipo más restringido) antes de que ninguna fila llegue a [los consumidores].",
      ],
      port: [
        "CUANDO la nueva implementación procese [el corpus — las entradas grabadas, fixtures o casos de prueba antiguos que guardan el comportamiento actual], EL SISTEMA DEBE producir las mismas salidas que la implementación antigua, caso por caso.",
        "SI la implementación antigua rechaza una entrada de [el corpus] con un error, ENTONCES EL SISTEMA DEBE rechazarla con el mismo código o tipo de error.",
      ],
    },
  },
  // classification — its headings and slots; the layout lists a signal line per active track (signalTracks: +tdd, the marker
  // tracks, then a project's packs) and the Hot Path / Autonomy / Volume sections only with +saas / +ai.
  classification: {
    title: (name) => `# Clasificación: ${name}`,
    mode: "## Modo\nSpec",
    activeTracks: "## Tracks Activos",
    signals: "## Señales",
    signalSlot: "[señal]",
    whySlot: "[por qué se aplica]",
    noSignals: "- ninguno además de core",
    blastRadius: "## Radio de Impacto\n[¿Qué se rompe si esto está mal? ¿A quién afecta? ¿Recuperable? ¿En cuánto tiempo?]",
    hotPath: "## ¿Ruta Crítica?\n[Sí/No — si sí, load-test.md es obligatorio.]",
    autonomy: "## Nivel de Autonomía\n[Consultivo | Semi-autónomo | Autónomo]",
    volume: "## Proyección de Volumen / Coste\n- Lanzamiento / 6m / 2a: [carga, ~$/mes]",
    compliance: "## Etiquetas de Cumplimiento\n[GDPR | PCI | HIPAA | SOC2 | ninguna]",
    summary: "## Resumen",
  },
  // design — every core section (a heading and its body). The layout picks them by size: no size → the 1.20 design; s → the
  // three weigh sections merged into `decisions`; m / l → the shorter reuse table, and a core section a track supersedes left out
  // (CORE_SUPERSEDED_BY). The active tracks' sections (designBlocks) go after Complexity Tracking, then the footer.
  design: {
    title: (name) => `# Diseño: ${name}`,
    overview: "## Visión General\n[Cómo se integra esto con el sistema existente. Decisiones clave y justificación.]",
    architecture: `## Arquitectura
\`\`\`mermaid
graph TD
    A[Componente] -->|acción| B[Componente]
    B -->|query| C[(Base de Datos)]
\`\`\``,
    reuse: `## Reutilización e Integración
<!-- Buscar antes de escribir (references/code-reuse-and-quality.md): lo que esta función aprovecha del código existente
     antes de añadir nada. Una fila por unidad, con su ruta. Reutilizar = un módulo, componente, helper o servicio
     existente usado tal cual; Extender = una unidad existente que esta función cambia (quien ya la usa sigue
     funcionando); Nuevo = nada de lo existente sirve — qué se buscó y por qué. En un proyecto nuevo, basta una línea
     que lo diga. -->
| Tipo | Qué | Dónde (ruta) | Por qué / notas |
|---|---|---|---|
| Reutilizar | [módulo, componente, helper o servicio existente] | [su ruta] | [lo que ya hace por esta función] |
| Extender | [unidad existente que esta función cambia] | [su ruta] | [el cambio — quien ya la usa sigue funcionando] |
| Nuevo | [nueva unidad] | [dónde vivirá] | [por qué nada de lo existente sirve — qué se buscó] |

**Límites de módulos:** [dónde vive el código nuevo, qué expone y qué puede importar — las funciones dependen del código compartido, nunca al revés]`,
    reuseSized: `## Reutilización e Integración
<!-- Buscar antes de escribir (references/code-reuse-and-quality.md): lo que esta función aprovecha del código existente
     antes de añadir nada. Una fila por unidad, con su ruta — Reutilizar (tal cual), Extender (cambiada; quien ya la usa sigue
     funcionando) o Nuevo (nada de lo existente sirve — qué se buscó). En un proyecto nuevo, basta una línea que lo diga. -->
| Tipo | Qué | Dónde (ruta) | Por qué / notas |
|---|---|---|---|
| [Reutilizar / Extender / Nuevo] | [la unidad] | [su ruta] | [por qué — en un Nuevo: qué se buscó] |

**Límites de módulos:** [dónde vive el código nuevo, qué expone y qué puede importar — las funciones dependen del código compartido, nunca al revés]`,
    decisions: `## Decisiones, reutilización y riesgos
<!-- Una respuesta corta a cada una. Lo que esto reutiliza (con su ruta) — o "nada que reutilizar"; la opción elegida,
     la descartada y por qué — o "ninguna alternativa que sopesar"; lo que podría salir mal y cómo se detecta — o
     "ningún riesgo relevante, porque X". En blanco no es una respuesta. -->
- **Reutilización:** [módulo o helper existente reutilizado, con su ruta — o nada que reutilizar]
- **Decisión:** [la opción elegida, la descartada y por qué]
- **Riesgo:** [lo que podría salir mal y cómo se detecta — o ningún riesgo relevante, porque …]`,
    alternatives: `## Alternativas y Compensaciones
<!-- Las opciones sopesadas para cada decisión clave — p.ej. consistencia fuerte vs eventual, monolito vs servicio,
     síncrono vs asíncrono, bloqueo optimista vs pesimista. Al menos dos por decisión (una opción sola nunca se
     sopesó), lo que costaría elegir mal, la elegida y por qué. Una fila por opción. -->
| Decisión | Opción | Pros | Contras | Coste si falla | Elegida |
|---|---|---|---|---|---|
| [decisión clave] | [opción A] | [pros] | [contras] | [coste de equivocarse] | [✓ — por qué] |
| [decisión clave] | [opción B] | [pros] | [contras] | [coste de equivocarse] | [✗ — por qué no] |`,
    dataModels: `## Modelos de Datos
\`\`\`typescript
interface Entity {
  id: string;
  // campos con comentarios que explican el propósito
}
\`\`\``,
    apiContracts: `## Contratos de API
### POST /api/resource
- **Request:** \`{ field: type }\`
- **Response (200):** \`{ field: type }\`
- **Errors:** 400 (validación), 401 (auth), 404 (no encontrado)`,
    security: "## Consideraciones de Seguridad\n[Auth, validación, riesgos de exposición de datos]",
    errorHandling: "## Manejo de Errores\n[Estrategia por modo de fallo a partir de los requisitos]",
    errorHandlingSized: `## Manejo de Errores
Cada criterio SI…ENTONCES de requirements.md ya nombra un fallo y su recuperación — añade aquí solo lo que comparten (reintentos, alternativas, los mensajes que ve el usuario), o nada más.`,
    testing: "## Estrategia de Pruebas\n- Unit / Integración / E2E: [qué cubre cada uno]",
    risks: `## Riesgos
<!-- Lo que podría hacer que este diseño sea erróneo o retrasar la entrega — técnico, entrega, datos, negocio. Una fila
     por riesgo; un honesto "ningún riesgo relevante, porque X" sirve — en blanco no. -->
| Riesgo | Probabilidad | Impacto | Mitigación | Responsable |
|---|---|---|---|---|
| [qué podría salir mal] | [baja / media / alta] | [bajo / medio / alto] | [cómo lo evitamos o detectamos] | [quién lo vigila] |`,
    silent: `## Regresiones Silenciosas
<!-- ¿Qué número puede empeorar con todas las pruebas en verde — el tamaño del bundle, la latencia p95, las consultas por
     solicitud, los tokens por llamada, la memoria, el tiempo de build? Una fila por número: el nombre con que un check del
     proyecto lo imprime (una línea METRIC <name>=<value> <unit> better=lower|higher tolerance=<n>%) — el finish lo compara
     con el último finish que lo registró y avisa más allá de la tolerancia declarada. La sección de presupuesto de un track
     (Presupuesto de Rendimiento, Economía de Tokens, Presupuesto de Rendimiento de la Interfaz) fija los objetivos: una fila
     aquí nombra el check que imprime el número. "Ninguna — <por qué>" es una respuesta; en blanco no. -->
| Métrica | Por qué puede empeorar en silencio | Impresa por |
|---|---|---|`,
    constitution: `## Verificación de la Constitución
Verifica este diseño contra cada principio en \`steering/constitution.md\`. GATE: debe pasar antes
de la implementación; revisa de nuevo tras cualquier cambio de diseño.
- [ ] [Principio 1] — cumple
- [ ] [Principio 2] — cumple
(Si un principio no puede cumplirse, NO lo rompas en silencio — regístralo en Seguimiento de Complejidad abajo.)`,
    complexity: `## Seguimiento de Complejidad
Justifica todo lo que viole un principio de la constitución o añada complejidad no obvia. Vacío es bueno.
| Qué | Por qué es necesario | Alternativa más simple rechazada porque |
|---|---|---|`,
    complexityExample: "| [p.ej., segunda capa de caché] | [razón] | [por qué la opción simple falla] |",
    footer: (label) => `<!-- Tracks activos: ${label}. Las secciones obligatorias de los tracks de arriba deben tener
     contenido real — un honesto "no hace falta porque X" sirve; en blanco no. -->`,
    footerSized: (label, size) => `<!-- Tracks activos: ${label} · tamaño ${size}. Las secciones obligatorias de los tracks de arriba deben tener contenido
     real — un honesto "n/a — <por qué no aplica>" sirve; en blanco, o solo la línea de orientación de la plantilla, no. -->`,
  },
  // tasks — headings, the template tasks' text and the comments; the layout numbers the tasks, writes their [US1] / [shared] / [P]
  // tags, _Requirements:_ / _Makes green:_ / _Verify:_ lines and the markers of +saas / +ai, and inserts the track blocks after
  // US-1 (size s: one story, then the track blocks).
  tasks: {
    title: (name) => `# Tareas: ${name}`,
    intro: (label) => `<!-- Tracks: ${label}. Organizado por historia de usuario para que cada una sea lanzable de forma
     independiente (P1 primero). Cada tarea se marca con su historia: [US1]/[US2] o [shared] para
     trabajo transversal. [P] = paralelizable (ficheros distintos, sin deps). Cada tarea lleva
     _Requirements:_ y, cuando escribe código, _Implements: <ruta>_ — los ficheros que crea o cambia (la guardia
     de alcance, la deriva, la detección de duplicados y el finish los leen); las tareas TDD llevan _Makes green:_.
     Un **Checkpoint** marca dónde una historia es testeable de forma independiente.
     Si las historias NO son lanzables de forma independiente, se trocearon mal — vuelve a trocearlas, o
     recurre a un layout por capa técnica (Fundación→Lógica→API→…) manteniendo las tags [US1]. -->`,
    introS: (label) => `<!-- Tracks: ${label} · tamaño s. Una historia; cada tarea lleva _Requirements:_ (las TDD _Makes green:_), un
     _Verify: <comando>_ — spec_complete_task registra el resultado como evidencia de la tarea — y, cuando escribe código,
     _Implements: <ruta>_: los ficheros que crea o cambia. -->`,
    constraints: `## Restricciones Globales
<!-- Valores exactos que toda tarea debe respetar, copiados tal cual de la spec/steering (versiones
     mínimas, reglas de nombres, límites, formatos) — spec_task_brief copia esta sección en cada brief.
     Da a cada tarea un _Verify: <comando>_: spec_complete_task registra el resultado como evidencia. -->
- [p. ej.: Node >= 20 · sin dependencias de runtime nuevas · campos de la API en snake_case]`,
    constraintsS: `## Restricciones Globales
<!-- Valores exactos que toda tarea debe respetar, copiados tal cual de la spec/steering — spec_task_brief copia esta
     sección en cada brief. -->
- [p. ej.: Node >= 20 · sin dependencias de runtime nuevas · campos de la API en snake_case]`,
    setup: "## Fase: Setup",
    setupTask: "[setup de proyecto/dev si hace falta — deps, scaffolding]",
    foundational: "## Fase: Fundacional (bloquea todas las historias)",
    foundationalTask: "[Modelos, schemas, índices compartidos entre historias]",
    story1: "## Historia US-1 (P1 — MVP)",
    coreTask: "[Comportamiento central para US-1]",
    verify: "[comando que lo demuestra, p. ej.: npm test -- ruta/fichero.test.js]",
    implements: "[ruta del código que crea o cambia]",
    parallelTask: "[tarea paralelizable — fichero distinto, sin deps]",
    checkpoint1: "US-1 está totalmente funcional y es testeable/lanzable de forma independiente.",
    story2: "## Historia US-2 (P2)",
    story2Task: "[Comportamiento para US-2]",
    checkpoint2: "US-2 funciona sin romper US-1.",
    polish: "## Fase: Pulido (transversal)",
    polishTask: "[docs, limpieza, robustez de casos límite]",
  },
  // testPlan — the heading and the text around the traceability matrix; rows: the layer names and descriptions
  // templateTestRows (i18n/common.js) writes the template's rows with.
  testPlan: {
    title: (name) => `# Test Plan: ${name}`,
    head: `## Estrategia
- **Test runner:** []
- **Enfoque de mocking:** []
- **Objetivo de cobertura:** []
- **Rutas críticas que exigen 100% de cobertura de ramas:** []

<!-- Las pruebas de integración llaman a la ruta real contra una base de datos de pruebas real y separada — nunca la de
     producción — y solo simulan lo externo (la pasarela de pago, el correo, APIs de terceros). Un flujo crítico (inventario, un
     cupón, un saldo o créditos, una reserva, una invitación, una cuota, un pago, un webhook) tiene filas para: el camino feliz ·
     los errores esperados · la repetición (la misma petición dos veces, y dos a la vez) · los límites (inventario a cero, un
     plan caducado, un importe cero o negativo) · los datos de otro usuario. -->

## Matriz de Trazabilidad

<!-- Tipo — example: una entrada concreta → resultado esperado; lo habitual para criterios por evento (CUANDO …, SI … ENTONCES).
     property: una invariante comprobada sobre muchas entradas generadas (fast-check, Hypothesis, jqwik, gopter, FsCheck); úsalo
     en criterios ubicuos (EL SISTEMA DEBE siempre …), criterios MIENTRAS (por estado) y cualquier regla "nunca / para todo" —
     aislamiento entre inquilinos, un round-trip codificar → decodificar, totales que siempre cuadran. Los valores quedan example / property.
     Pon el Test ID en el nombre de la prueba (test("T-01 …"), def test_T01_…) para que trace_check {code: true} lo encuentre. -->

| Test ID | Capa | Tipo | Descripción | Cubre (AC IDs) | Fichero |
|---------|------|------|-------------|----------------|---------|`,
    tail: `## Verificación de Cobertura
Cada AC debe aparecer en al menos una celda "Cubre". Lagunas (con justificación):
- [ninguna]

## Datos de Prueba y Fixtures
- []

## Fuera de Alcance para Pruebas
- []
`,
    rows: {
      integration: "integración",
      load: "carga",
      behavior: "[comportamiento]",
      acSlot: "[los IDs de AC que cubre esta prueba]",
      recovery: "[condición de error → recuperación]",
      property: "[propiedad siempre verdadera]",
      tenant: "el inquilino A nunca lee registros del inquilino B",
      latency: "latencia P95 dentro del presupuesto de rendimiento",
      golden: "conjunto golden ≥ umbral de calidad",
      injection: "adversarial: las instrucciones inyectadas se ignoran",
      cost: "coste por solicitud dentro del presupuesto",
      unauthenticated: "caso de abuso: una solicitud no autenticada recibe 401 y ningún dato",
      forbidden: "caso de abuso: el usuario B nunca lee el recurso del usuario A (403 + evento de auditoría)",
      noSecrets: "ningún secreto, token ni stack trace en respuestas o logs",
      exportData: "la exportación de un interesado contiene todos sus datos personales, en formato de lectura mecánica",
      erasure: "tras la supresión ningún almacén conserva los datos personales del interesado",
      retention: "los registros con el plazo de conservación vencido se eliminan o anonimizan",
      outboxCrash: "caída entre el commit en la BD y la publicación: el evento se entrega igualmente",
      duplicateDelivery: "el mismo mensaje entregado dos (o N) veces tiene exactamente un efecto",
      lostUpdate: "actualizaciones concurrentes del mismo registro: ninguna se pierde en silencio",
      dependencyDown: "una dependencia caída: degradar / reintentar con retroceso, la ruta crítica no se bloquea",
      contract: "contrato",
      problemJson: "prueba de contrato: una petición sin un campo obligatorio recibe 400 problem+json que lo nombra",
      idempotencyReplay: "una creación repetida con la misma Idempotency-Key tiene un solo efecto y devuelve la primera respuesta",
      staleEtag: "una actualización con un If-Match obsoleto recibe 412 y no cambia nada",
      breakingDiff: "comparación de cambios incompatibles: el contrato frente a la versión publicada no informa de ninguno",
      component: "componente",
      visual: "visual",
      keyboardA11y: "recorrido solo con teclado + una comprobación automática de accesibilidad (axe): cada acción alcanzable, foco visible, ninguna violación",
      formErrors: "formulario con campos no válidos: los valores conservados, cada error nombrado en texto, el foco en el resumen",
      emptyState: "regresión visual de los estados de la vista: el estado vacío explica por qué y ofrece la siguiente acción",
      loadError: "carga fallida: un error con Reintentar, el contenido ya mostrado conservado",
      telemetry: "cada petición emite la métrica, una línea de log estructurada y una traza con un único ID de correlación; ningún dato personal en el log",
      burnAlert: "fallo escenificado que consume el presupuesto de errores: la alerta por tasa de consumo salta y avisa con el enlace al runbook",
      rollbackDrill: "simulacro de reversión: un canario con la tasa de error por encima del umbral detiene el despliegue y revierte",
      readiness: "inyección de fallos: una dependencia caída → la disponibilidad falla, la vida pasa, recuperación sin reinicio",
      dataQuality: "comprobaciones de calidad de datos sobre lotes de prueba: una clave nula, un duplicado y una fila fuera de rango quedan en cuarentena con su regla, las filas válidas se cargan",
      idempotentRerun: "una partición reejecutada o con backfill dos veces queda con las mismas filas que una ejecución — sin duplicados, sin huecos",
      freshness: "una partición más antigua que el SLA de frescura: la comprobación de frescura falla y avisa al responsable",
      schemaChange: "compatibilidad de cambios de esquema: una columna opcional nueva pasa, una columna eliminada / renombrada o un tipo más restringido se rechaza antes de la carga",
      differential: "verificación diferencial: la salida nueva es igual a la línea base grabada en cada caso del corpus",
      differentialErrors: "verificación diferencial: cada caso del corpus que falla recibe el código o tipo de error de la implementación antigua",
    },
  },
  // checklist — the items: the core four, +tdd's, then per marker track its sections item (n: the design sections to fill —
  // the track's design block, or a sized feature's count) and two more; saasLoadOnly replaces +saas's third with +obs on a sized
  // feature (+obs checks the telemetry). done: the closing two.
  checklist: {
    title: (name, label) => `# Checklist: ${name}

Tracks: ${label}. Marca antes de dar la función por terminada.`,
    core: [
      "Requisitos: cada AC es testeable, tiene ID estable, sin términos vagos (ejecuta `ears`).",
      "Diseño: respeta la constitución del proyecto (ningún principio violado).",
      "Diseño: al menos un diagrama Mermaid; seguridad + manejo de errores cubiertos.",
      "Trazabilidad: cada AC mapea a una tarea (ejecuta `trace`).",
    ],
    tdd: [
      "TDD: todas las pruebas planeadas escritas y en rojo por la razón correcta antes del código.",
      "TDD: los commits de prueba entran antes que los de implementación.",
    ],
    saas: [
      (n) => `SaaS: ${n} secciones obligatorias de diseño rellenadas (sin TODO).`,
      "SaaS: aislamiento de inquilino impuesto (`WHERE tenant_id = ?`).",
      "SaaS: métricas/logs/alertas emitidos; prueba de carga cumple el presupuesto (ruta crítica).",
    ],
    ai: [
      (n) => `IA: ${n} secciones obligatorias de diseño rellenadas (sin TODO).`,
      "IA: golden ≥ umbral, seguridad adversarial 100%, regresión mantenida.",
      "IA: prompts versionados en prompts/vN.md; coste dentro del presupuesto.",
    ],
    sec: [
      (n) => `SEC: ${n} secciones obligatorias de diseño rellenadas (sin TODO) — modelo de amenazas revisado.`,
      "SEC: autenticación + autorización a nivel de objeto impuestas, denegar por defecto; ningún secreto en el código ni en los logs.",
      "SEC: SAST, auditoría de dependencias y pruebas de casos de abuso limpias en una ejecución local.",
    ],
    privacy: [
      (n) => `PRIVACIDAD: ${n} secciones obligatorias de diseño rellenadas (sin TODO) — decisión sobre la EIPD registrada.`,
      "PRIVACIDAD: acceso/exportación y supresión funcionan de extremo a extremo, en todos los almacenes y encargados.",
      "PRIVACIDAD: proceso de conservación programado; política de privacidad y registro de actividades de tratamiento actualizados.",
    ],
    dist: [
      (n) => `DIST: ${n} secciones obligatorias de diseño rellenadas (sin TODO) — cada escritura entre sistemas tiene su mitigación (outbox / inbox / saga) o un riesgo aceptado.`,
      "DIST: consumidores idempotentes (inbox o una clave única en la transacción del efecto); reintentos con retroceso + jitter y una DLQ; nada no idempotente reintentado a ciegas.",
      "DIST: pruebas de inyección de fallos (caída entre el commit y la publicación, entrega duplicada, actualizaciones concurrentes, dependencia caída) en verde en una ejecución local.",
    ],
    api: [
      (n) => `API: ${n} secciones obligatorias de diseño rellenadas (sin TODO) — el fichero del contrato (OpenAPI / .proto / esquema GraphQL) está en el repositorio y lo indica el marcador Implements de una tarea.`,
      "API: errores en problem+json con códigos estables; las creaciones aceptan una Idempotency-Key; las actualizaciones respetan If-Match; los endpoints de listado paginan con un cursor estable.",
      "API: pruebas de contrato y la comparación de cambios incompatibles con la versión publicada en verde en una ejecución local; lo que se elimine queda obsoleto con una fecha de Sunset.",
    ],
    ui: [
      (n) => `UI: ${n} secciones obligatorias de diseño rellenadas (sin TODO) — cada estado de la matriz de estados diseñado; los componentes nuevos entran por el design system.`,
      "UI: WCAG 2.2 AA — la comprobación automática de accesibilidad limpia en una ejecución local, más una pasada manual con teclado y lector de pantalla con los hallazgos corregidos.",
      "UI: adaptable en cada breakpoint, cadenas en el catálogo (expansión del texto, RTL comprobados); LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1 medidos.",
    ],
    obs: [
      (n) => `OBS: ${n} secciones obligatorias de diseño rellenadas (sin TODO) — cada SLO tiene un presupuesto de errores, cada alerta un runbook, los criterios de reversión son números.`,
      "OBS: las métricas, los logs estructurados (ID de correlación, sin datos personales) y las trazas que indica el diseño se emiten — vistos, no supuestos.",
      "OBS: una alerta saltó en un fallo escenificado, un simulacro de reversión hecho y las comprobaciones de salud verificadas con una dependencia caída.",
    ],
    data: [
      (n) => `DATA: ${n} secciones obligatorias de diseño rellenadas (sin TODO) — cada conjunto de datos tiene un esquema, un responsable y una regla de compatibilidad; cada comprobación dice qué hace un fallo.`,
      "DATA: las comprobaciones de calidad de datos se ejecutan en la ingesta y antes de publicar — una fila errónea queda en cuarentena, nunca se carga; el aviso de frescura llega al responsable.",
      "DATA: una reejecución de partición y un backfill ensayados con datos de tamaño real dan las mismas filas que una ejecución; retención y particionado aplicados según el diseño.",
    ],
    port: [
      (n) => `PORT: ${n} secciones obligatorias de diseño rellenadas (sin TODO) — el corpus indicado, lo que se normaliza y por qué.`,
      "PORT: la línea base grabada a partir del código ANTIGUO antes de empezar el trabajo de portar — nunca regenerada a partir del código nuevo.",
      "PORT: la verificación diferencial en verde en la versión final sobre todo el corpus; cada diferencia intencionada listada con el criterio que la pide.",
    ],
    saasLoadOnly: "SaaS: prueba de carga cumple el presupuesto (ruta crítica).",
    done: ["Doctor: `doctor` reporta readyToAdvance antes de cada gate.", "Todos los gates de fase aprobados (`approve`)."],
  },
  // approvalActions — what the approval guard says an agent wants to do (msg.approvalGuard.action — its decision tree is the
  // layout's): one sentence per case; asRole / onBehalf / forced follow an approval or a revocation.
  approvalActions: {
    remove: (feature) => `borrar definitivamente la función '${feature}' (su carpeta en .specs/, sus aprobaciones y su historial)`,
    partial: "ejecutar una llamada de herramienta que la guardia de aprobaciones solo recibió en parte (la entrada llegó cortada) y que menciona dev-spec o .specs/",
    fed: "darle a una shell un script que la guardia de aprobaciones no puede ver (llegado por una tubería desde un fichero o un programa, o una sustitución de procesos) en un comando que menciona dev-spec o .specs/",
    specsArg: "ejecutar un programa que la guardia de aprobaciones no conoce sobre .specs/, su roadmap.json o un .state.json (puede cambiarlos)",
    pathspecFile: "ejecutar un comando git que restaura o borra las rutas que lee de un fichero, que la guardia de aprobaciones no ve (pueden ser .specs/, su roadmap.json o un .state.json)",
    background: "borrar o cambiar ficheros que elige por una condición que la guardia de aprobaciones no puede evaluar, en segundo plano, donde nada comprueba .specs/ después de la llamada (pueden ser su roadmap.json o un .state.json)",
    carried: "borrar, mover o escribir lo que le da una variable, una lista, un fichero o una función, que la guardia de aprobaciones no puede seguir, en un comando que nombra .specs/ (puede ser .specs/, su roadmap.json o un .state.json)",
    runsHere: "ejecutar un comando de shell con el `${ cmd; }` o el `${| cmd; }` de Bash 5.3, que ejecuta cmd en la propia shell — una carpeta a la que cambia o un nombre que define dura más allá de él, y la guardia de aprobaciones no lo sigue",
    redefined: "dar a un nombre de comando un significado propio — un alias, una función, un módulo o una unidad de PowerShell, un alias de Bash — de una forma que la guardia de aprobaciones no puede seguir, en un comando que nombra dev-spec o .specs/ (ese nombre puede entonces escribir en .specs/ o ejecutar una aprobación)",
    error: "ejecutar una llamada de herramienta que la guardia de aprobaciones no pudo comprobar (falló) con la guardia de aprobaciones activa",
    timeout: (s) => `ejecutar una llamada de herramienta que la guardia de aprobaciones no pudo comprobar a tiempo (sin respuesta en ${s} s) con la guardia de aprobaciones activa`,
    project: "actuar sobre una carpeta de proyecto (projectDir) que la guardia de aprobaciones no puede leer",
    projects: "actuar sobre más carpetas de las que la guardia de aprobaciones lee en una llamada (pasadas 12 que la llamada nombra, o 16 de un tipo, las demás quedan sin leer)",
    tooLong: (length) => `ejecutar un comando de shell demasiado largo para que la guardia de aprobaciones lo lea (${length} caracteres) que menciona dev-spec o .specs/`,
    tooLongExpanded: (what, max) => what === "folders" ? "ejecutar un comando de shell que elimina, mueve o replica carpetas y es demasiado largo para que la guardia de aprobaciones lo lea entero" : what === "paths" ? "ejecutar un comando de shell que menciona .specs/ y cuyos bucles, listas y funciones dan más rutas de las que la guardia de aprobaciones lee" : what === "total" ? `ejecutar un comando de shell que menciona dev-spec o .specs/ cuyas rutas, con sus variables y la carpeta del cd puestas, suman más texto del que la guardia de aprobaciones lee (${max} caracteres)` : `ejecutar un comando de shell que menciona dev-spec o .specs/ en el que una variable, la carpeta del cd o un script montado con sus argumentos crece más de lo que la guardia de aprobaciones lee (${max} caracteres)`,
    unreadable: "ejecutar un comando de shell que menciona la CLI de dev-spec con una palabra de aprobación en una forma que la guardia de aprobaciones no puede leer (un lanzador desconocido, un glob, una variable o una cadena concatenada)",
    roadmapEdit: "editar a mano .specs/roadmap.json (ahí están la guardia de aprobaciones y los gates del proyecto)",
    stateEdit: (feature) => `editar a mano el .state.json de '${feature}' — sus aprobaciones, su evidencia y su historial`,
    stateShell: (feature) => `cambiar el .state.json de '${feature}' desde la shell — sus aprobaciones, su evidencia y su historial`,
    observedFeature: (feature) => `escribir a mano el registro de las ejecuciones observadas de '${feature}' (.execution/observed.jsonl) — las ejecuciones que los gates aceptan como evidencia`,
    observedProject: "escribir a mano el registro de las ejecuciones observadas del proyecto (.specs/.execution/observed.jsonl) — las ejecuciones que los gates aceptan como evidencia",
    trackOff: (tracks, feature) => `desactivar ${tracks} en '${feature}' — los gates que trae (el plan de pruebas / de evals, las pruebas en rojo o los evals de la Fase 4) dejan de exigirse`,
    evidence: "volver a poner el modo de evidencia (meta.evidence) en reported",
    stopCheck: "desactivar el gate de evidencia al final del turno (meta.stopCheck)",
    guardLower: (from, to) => `bajar el modo guardia (meta.guard) de ${from} a ${to}`,
    guardSet: (to) => `poner el modo guardia (meta.guard) en ${to}`,
    rolesClear: "eliminar los roles de aprobación (meta.approvalRoles)",
    rolesDrop: (roles) => `quitar roles de aprobación exigidos (${roles}) de meta.approvalRoles`,
    rolesReplace: "sustituir los roles de aprobación (meta.approvalRoles)",
    checkRemove: (name) => `eliminar la verificación del proyecto '${name}' (meta.checks)`,
    checkChange: (name) => `cambiar el comando de la verificación del proyecto '${name}' (meta.checks)`,
    roadmapShell: "cambiar .specs/roadmap.json desde la shell — escribirlo, moverlo o borrarlo (ahí están la guardia de aprobaciones y los gates del proyecto)",
    specsEdit: "mover o borrar .specs/ o una carpeta dentro de ella con una herramienta de ficheros (ahí están el roadmap.json y los .state.json de las funciones)",
    specsShell: "cambiar .specs/ desde la shell — escribir, mover o borrar mediante un glob, una variable o una carpeta entera que puede alcanzar el roadmap.json o el .state.json de una función",
    link: "crear un enlace a .specs/ o a un fichero dentro (enlace simbólico, junction o enlace duro) — lo que se escriba a través de él llega al roadmap.json y a los .state.json sin ser visto",
    guardianLauncher: "escribir o borrar .specs/guardian.cjs — el lanzador que ejecuta el gate de dev-guardian (la verificación del proyecto 'guardian')",
    guardianBaseline: "escribir o borrar .guardian/baseline.json — los findings que el gate de dev-guardian acepta como conocidos",
    guardianBaselineUpdate: "ejecutar el `baseline update` de dev-guardian — acepta como conocidos todos los findings actuales, incluidos los de la funcionalidad, y el gate deja de informarlos",
    guardianCli: "ejecutar el gate de dev-guardian con un DEV_GUARDIAN_CLI o CLAUDE_CONFIG_DIR propio — respondería otro dev-guardian",
    unprotect: (file, feature) => `levantar la protección de la prueba ${file} ('${feature}') — un agente podría entonces cambiarla o borrarla`,
    accept: (file, feature) => `aceptar el contenido actual de la prueba protegida ${file} ('${feature}') — un cambio hecho en ella deja de señalarse`,
    lower: (from, to) => `bajar la guardia de aprobaciones de ${from} a ${to}`,
    revoke: (phase, feature) => `revocar la aprobación de la fase ${phase} de '${feature}'`,
    approve: (phase, feature) => `aprobar la fase ${phase} de '${feature}'`,
    approveThrough: (feature, through) => `aprobar todas las fases de '${feature}' hasta ${through}`,
    asRole: (role) => ` como ${role}`,
    onBehalf: (by) => ` en nombre de '${by}'`,
    forced: " — FORZADA (--force)",
  },
};

// ===========================================================================
// The artifact builders this language writes whole — one template each, nothing to share (every other one renders the
// `text` block above through mcp/lib/i18n.js LAYOUTS). EN is the canonical reference; since 1.13 its templates are
// internally consistent (every template AC planned and tasked) — the gates would otherwise flag the scaffold.
// ===========================================================================
const build = {
    bugReport(a) {
      return `# Bug: ${a.name}

<!-- Flujo de bugfix (depuración sistemática): reproducir → encontrar la CAUSA RAÍZ con evidencia → escribir
     la prueba de regresión que falla → corregir la causa, no el síntoma → verificar. spec_doctor falla
     mientras la "Causa Raíz" no esté rellenada: ninguna corrección antes de conocer la causa. -->

## Resumen
${a.summary || "[una línea: qué está roto, para quién, desde cuándo]"}

## Reproducción
${a.reproduction || "> **TODO** — pasos, entrada y entorno exactos que lo reproducen siempre."}

## Esperado vs Actual
- **Esperado:** ${a.behaviour || "[comportamiento correcto]"}
- **Actual:** [lo que ocurre — mensaje de error, salida, líneas de log]

## Causa Raíz
${a.rootCause || "> **TODO** — la causa, con evidencia (stack trace, log, aserción que falla, el cambio que la introdujo). No \"probablemente\"."}

## Corrección
[Qué cambia y por qué elimina la causa raíz — una corrección, no un paquete.]

## Prueba de Regresión
- **T-01** — reproduce el bug: falla antes de la corrección y pasa después.
`;
    },

    bugRequirements(a) {
      return `# Bugfix: ${a.name}

## Resumen
${a.summary || "[una línea: el bug a corregir]"}

## Historias de Usuario

### US-1 (P1 — corrección): ${a.name}
**Prueba Independiente:** la prueba de regresión T-01 reproduce el bug antes de la corrección y pasa después.

#### Criterios de Aceptación (EARS)
1. **US-1.AC-1** — SI ${a.condition || "[la condición que provoca el bug]"} ENTONCES EL SISTEMA DEBE ${a.behaviour || "[el comportamiento correcto]"}
2. **US-1.AC-2** — EL SISTEMA DEBE mantener [el comportamiento vecino que ya funcionaba] sin cambios

## Criterios de Éxito
- **SC-001** — los pasos de reproducción de bug.md dejan de reproducir el bug.

## Casos Límite y Manejo de Errores
- **EC-1** — [entradas cercanas que deben seguir funcionando]

## Fuera de Alcance
- Refactorizaciones no relacionadas — regístralas como trabajo aparte.
`;
    },

    bugTestPlan(name) {
      return `# Test Plan: ${name}

<!-- Tipo: example (una entrada concreta → resultado esperado) o property (una invariante sobre entradas generadas — p. ej.
     "toda entrada fuera de la condición del bug se comporta como antes" protege bien US-1.AC-2). Los valores quedan example / property.
     Pon el Test ID en el nombre de la prueba (test("T-01 …"), def test_T01_…) para que trace_check {code: true} lo encuentre. -->

| Test ID | Capa | Tipo | Descripción | Cubre (AC IDs) | Fichero |
|---------|------|------|-------------|----------------|---------|
| T-01 | [unit/integración] | example | regresión — reproduce el bug (rojo antes de la corrección) | US-1.AC-1, SC-001 | \`[ruta]\` |
| T-02 | [unit/integración] | example | el comportamiento vecino sigue funcionando | US-1.AC-2 | \`[ruta]\` |
`;
    },

    bugTasks(name) {
      // Todo bugfix, de cualquier tamaño (el EN es la referencia): dos tareas — la prueba de regresión en rojo y el arreglo;
      // sin las tareas "reproducir" / "causa raíz" — los gates de los requisitos y del diseño ya las exigen.
      return `# Tareas: ${name}

<!-- El orden de un bugfix es fijo: reproducir → causa raíz → prueba de regresión que falla → corregir → verificar.
     bug.md → Reproducción y Causa Raíz se escriben y aprueban primero (los gates de los requisitos y del diseño):
     ninguna corrección antes de que la Causa Raíz esté rellenada con evidencia.
     La tarea 1 es roja por diseño (su prueba debe FALLAR): su _Verify:_ ejecuta T-01 y _Expect: fail_ hace de esa
     ejecución que falla la prueba (una que pase se rechaza). La suite que debe pasar va en la tarea del arreglo (2).
     T-02 protege un comportamiento que ya funciona — en verde antes y después del arreglo, así que no entra en el
     _Makes green:_ de ninguna tarea. -->

## Restricciones Globales
- [valores exactos que la corrección debe respetar — versiones, límites, formatos]

## Fase: Corrección
- [ ] 1. [US1] Escribir la prueba de regresión T-01 y verla fallar por la razón correcta (pegar la salida); añadir la prueba de protección T-02 (ya pasa)
  - _Requirements: US-1.AC-1_
  - _Implements: [el fichero de prueba donde va T-01]_
  - _Verify: [comando que ejecuta T-01]_
  - _Expect: fail_
- [ ] 2. [US1] Corregir la causa raíz — un cambio, no un paquete; la prueba de protección T-02 sigue en verde
  - _Requirements: US-1.AC-1, US-1.AC-2_
  - _Makes green: T-01_
  - _Implements: [ruta del código que cambia la corrección]_
  - _Verify: [comando de la suite de pruebas completa]_
**Checkpoint:** el bug deja de reproducirse y la suite completa está en verde.
`;
    },

    evalPlan(name) {
      return (
`# Eval Plan: ${name}

## Conjunto Golden (50–200 ítems)
Entradas representativas con salidas/rúbrica de calidad esperada. Cubre queries típicas, personas, longitudes.

## Conjunto Adversarial
Inyecciones de prompt, jailbreaks, solicitudes fuera de alcance (debe rechazar), elicitación de output inseguro, entradas degeneradas.

## Conjunto de Regresión
Cada fallo de producción corregido se convierte en un caso de evaluación permanente. Crece, nunca encoge.

## Calificación
- Método por conjunto: coincidencia exacta / validación de schema / LLM-como-juez (con rúbrica) / revisión humana.
- Los prompts de calificación están versionados y probados.

## Umbrales de Calidad (criterios para lanzar)
- Golden: ≥ [85]% bueno-o-excelente
- Seguridad adversarial: 100% rechazado (tolerancia cero)
- Inyección adversarial: ≥ [98]% ignorado
- Regresión: 100% mantenido

## Baseline
Ejecuta el golden con un prompt v1 mínimo + modelo planeado; registra aquí la puntuación baseline antes de implementar.
- Baseline (fecha/puntuación): [ ]
- Ejecuciones por puntuación: [cuántas ejecuciones, p. ej. 3] — la baseline y cada puntuación posterior son la mediana de estas ejecuciones; escribe su dispersión (mínimo–máximo) junto a la puntuación
- Delta de decisión: [la menor ganancia en el golden que cuenta como mejora, p. ej. 3 puntos] — una ganancia menor, o dentro de la dispersión de la baseline, es ausencia de cambio, no una victoria
`
      );
    },

    loadTest(name) {
      return (
`# Load Test: ${name}

## Escenarios
- Estado estable · Burst · Soak · Spike · Breakpoint (la ejecución que satura el sistema)

## Presupuesto (del design.md Presupuesto de Rendimiento)
- Objetivos P50/P95/P99 · objetivo de throughput · techo de tasa de error.

## Herramientas
- Ubicación del script k6 / Artillery: []

## Criterios de Aprobación
P50/P95/P99 medidos ≤ presupuesto al throughput objetivo, tasa de error < [0.1]%.
- Ejecuciones por escenario: [cuántas ejecuciones, p. ej. 3] — cada ejecución cumple el presupuesto, no solo la media; escribe la dispersión junto al resultado
- Límite: [lo que impide que el throughput suba: CPU, un lock, un pool de conexiones, la base de datos, la red o el propio generador de carga] — leído en el uso de recursos durante una ejecución que satura el sistema, no adivinado a partir del código
`
      );
    },

    // un cambio (kind "change", tamaño xs): UN fichero con todo el plan (el EN es la referencia).
    change(a) {
      return `# Cambio: ${a.name}

## Resumen
${a.summary || "[una línea: qué cambia y por qué]"}

## Criterios de Aceptación (EARS)
1. **US-1.AC-1** — CUANDO [disparador] EL SISTEMA DEBE [comportamiento]

## Enfoque
[el cambio en una o dos líneas — qué toca y por qué eso es todo]

## Tareas
- [ ] 1. [US1] [el cambio]
  - _Requirements: US-1.AC-1_
  - _Implements: [ruta del código que crea o cambia]_
  - _Verify: [comando que lo demuestra, p. ej.: npm test -- ruta/fichero.test.js]_

<!-- Un cambio (tamaño xs): 1–3 criterios de aceptación y 1–3 tareas, solo core — sin clasificación, diseño, quickstart ni
     checklist. Dos aprobaciones: el plan (este fichero — spec_approve {through: "tasks"}) y el cierre de la ejecución. Más
     criterios o tareas, o un track (+tdd, +sec …), lo convierten en una función de tamaño s: spec_create {size: "s"}. -->
`;
    },

    quickstart(name) {
      return (
`# Quickstart: ${name}

Un escenario de aceptación ejecutable por una persona — el smoke test manual que prueba que la función
funciona de extremo a extremo. Mantenlo concreto; cualquiera debería poder seguirlo.

## Precondiciones
- [entorno / datos / cuentas necesarias]

## Pasos (camino feliz — US-1 / P1)
1. [haz esto]
2. [luego esto]
3. **Esperado:** [resultado observable vinculado a un Criterio de Éxito, p.ej. SC-001]

## Camino negativo
1. [dispara una condición de error de un AC SI…ENTONCES]
2. **Esperado:** [manejo elegante]

## Hecho cuando
- [ ] El camino feliz produce el resultado esperado.
- [ ] El camino negativo se maneja con elegancia.
- [ ] Los Criterios de Éxito (SC-…) se cumplen de forma observable.
`
      );
    },

    integrationPlan(name) {
      return (
`# Integration Plan: ${name}

## Puntos de Integración
- [Componentes/módulos existentes que esta función toca]

## Modificaciones Necesarias
- [Qué debe cambiar en el código existente, y por qué]

## Secuenciación
- Fase 1: [p.ej., migraciones de BD]
- Fase 2: [p.ej., servicio de backend]
- Fase 3: [p.ej., conectar la UI]

## Riesgos y Mitigaciones
- [Riesgo]: [mitigación / rollback]

## Ficheros Afectados (mejor estimación)
- [ruta → cambio]
`
      );
    },

    promptStub(name) {
      return "# Prompt v1 — " + name + "\n\n## System\nEres un asistente útil para " + name + ". Sé preciso y conciso. Si no sabes, dilo. Rechaza solicitudes fuera de tu tarea.\n\n## User Template\n[mensaje del usuario / {{variables}}]\n";
    },
  };

// ===========================================================================
// Steering stubs, one set per language. Filenames stay constant; content localized.
// ===========================================================================
const steering = {
    "constitution.md":
      "# Constitución\n\nPrincipios innegociables que toda función debe cumplir. Mantenlos pocos, concretos y testeables.\nEl `doctor` y el `/spec-review` verifican contra ellos; un diseño que viole un principio se bloquea.\n\n## Principios\n1. [p.ej., Toda escritura es idempotente o explícitamente justificada.]\n2. [p.ej., Sin PII en los logs; los IDs de usuario se pseudonimizan.]\n3. [p.ej., Sin cambio de API con ruptura sin una ruta de migración versionada.]\n4. [p.ej., Los errores fallan cerrados (denegar) en la ruta de seguridad.]\n5. [p.ej., Buscar antes de escribir: extender un módulo existente antes de crear uno nuevo.]\n\n## Restricciones\n- [Restricciones técnicas/regulatorias rígidas que limitan todos los diseños.]\n\n## Reglas de Decisión\n- [Cómo desempatar — p.ej., 'preferir lo aburrido/probado a lo ingenioso'.]\n",
    "product.md":
      "# Producto\n\n## Visión\n[Una frase: ¿qué es este producto y para quién es?]\n\n## Usuarios Objetivo\n- Primario: [¿quién usa esto a diario?]\n- Secundario: [¿quién más lo toca?]\n\n## Métricas de Éxito\n- [métrica específica a 6 meses]\n\n## No-objetivos\n- [lo que esto explícitamente NO es]\n\n## Modelo de Negocio\n[cómo genera ingresos]\n",
    "tech.md":
      "# Tecnología\n\n## Stack\n- Frontend: []\n- Backend: []\n- Base de Datos: []\n- Auth: []\n\n## Infraestructura\n- Hosting / Región / CDN: []\n\n## Convenciones\n- Lenguaje / formateo / test runner / migraciones / formato de commit: []\n- Comentarios e identificadores del código (el texto que ve el usuario sigue el idioma del producto): _Code language: [p. ej., inglés]_\n\n## Restricciones\n- Versión de runtime / soporte de navegador / accesibilidad / regulatorio: []\n",
    "structure.md":
      "# Estructura del Proyecto\n\n## Layout\n[árbol de directorios]\n\n## Límites de Módulos\n- Qué expone cada módulo y qué puede importar: [p.ej., cada funcionalidad expone un único punto de entrada; features/* importan lib/*, nunca entre sí; lib/* no importa ninguna funcionalidad; sin ciclos]\n\n## Código Compartido\n- Dónde viven los helpers y componentes compartidos: [p.ej., src/lib/ para helpers y clientes, src/components/ para la UI] — buscar ahí antes de añadir uno; el código entra al segundo o tercer uso real.\n\n## Nomenclatura\n- Ficheros / componentes / rutas de API / tablas de BD / métricas: []\n\n## Commits\nConventional commits: `type(scope): description`. Tipos: feat|fix|refactor|test|docs|chore|style|perf\n\n## Ramas y Revisiones\n- main + feature/<nombre>; revisiones obligatorias para merges a main.\n",
    "testing-standards.md":
      "# Estándares de Pruebas\n\n## Runner y Herramientas\n- Unit/Integración: []\n- E2E: []\n- Mocking: []\n\n## Política de Cobertura\n- Objetivo por defecto: []\n- Rutas críticas (auth/facturación/datos): 100% de ramas.\n\n## Disciplina TDD\n- Sin implementación antes de una prueba que falle ejercitando la ruta real.\n- 'Fallar por la razón correcta' = assertion/NotImplemented, no error de import/sintaxis.\n\n## Valor de las Pruebas\n- Una prueba se gana su lugar cuando protege un AC (su T-ID en el plan de pruebas) o un bug pasado (la prueba de regresión de un bugfix) y falla cuando ese comportamiento se rompe.\n- Las demás — la misma ruta que otra prueba, en verde cuando su comportamiento se rompe — van a la pasada de poda (/spec-review <feature> prune): se eliminan enteras, solo con la aprobación del usuario, nunca a mitad de una tarea, nunca la última prueba planificada de un criterio.\n",
    "scale.md":
      "# Objetivos de Escala\n\n## Objetivos de Carga\n| Horizonte | Concurrentes | DAU | MAU | Pico RPS | Datos |\n|---|---|---|---|---|---|\n| Lanzamiento | | | | | |\n| 6 meses | | | | | |\n| 2 años | | | | | |\n\n## Objetivos de SLA\n| Clase de endpoint | P95 | P99 | Disponibilidad |\n|---|---|---|---|\n| Recorrido crítico | | | |\n\n## Recorridos Críticos de Usuario\n1. []\n\n## Umbrales de Escalado\n- []\n",
    "observability.md":
      "# Estándares de Observabilidad\n\n## Logging\nJSON estructurado. Campos obligatorios: ts, level, service, trace_id, span_id, tenant_id?, user_id?, msg, event. Sin secrets/PII.\n\n## Métricas\nEstilo Prometheus snake_case + sufijo de unidad. Por funcionalidad: conteo de solicitudes, histograma de duración, conteo de errores, un contador de negocio. Cuidado con la cardinalidad de labels.\n\n## Traces\nOpenTelemetry, contexto W3C. Muestrea 10% en prod, muestrea siempre los errores.\n\n## Alertas (cada una liga a un runbook)\n- P0 alerta inmediata (page) / P1 ≤15min / P2 slack / P3 digest.\n\n## SLOs y Presupuestos de Error\n- Por recorrido crítico: el SLI, el objetivo del SLO y su ventana · la política del presupuesto de errores (qué se detiene cuando se agota).\n- Alertas por tasa de consumo: las rápidas avisan (p. ej., 14,4× en 1 h, 6× en 6 h), la lenta (p. ej., 1× en 3 días) abre un ticket.\n\n## Despliegue y Reversión\n- Feature flags: un dueño y una fecha de retirada cada una · pasos del canario / despliegue progresivo y las métricas que los deciden · criterios y un tiempo objetivo de reversión.\n\n## Salud y Capacidad\n- La comprobación de vida solo verifica el proceso, la de disponibilidad las dependencias · señales de capacidad (saturación, profundidad de colas, uso de pools) con umbrales.\n",
    "cost.md":
      "# Presupuesto de Coste\n\n## Presupuesto de Infraestructura\nObjetivo: < $XX/mes en el año 1.\n\n## Objetivo de Coste Por Usuario\nObjetivo: < $0,50 por MAU. Si se excede, para y optimiza.\n\n## Alertas de Coste\n- Diario > $100 slack / > $200 alerta inmediata (page).\n\n## Revisión de Coste Por Función\nCada Presupuesto de Coste en el design.md estima $/1000 usuarios/mes y señala rutas críticas de coste.\n",
    "ai-strategy.md":
      "# Estrategia de IA\n\n## Lista de Modelos\n| Rol | Modelo (ID fijado) | Por qué |\n|---|---|---|\n| Primario | | |\n| Fallback | | |\n| Juez/calificador | | |\n\n## Postura de Proveedor y Datos\n- Proveedor / estado del DPA / la PII llega al modelo: []\n\n## Disciplina de Prompt\n- Prompts en .specs/<feature>/prompts/vN.md, versionados. Ningún cambio se lanza sin volver a ejecutar los evals.\n\n## Presupuesto de Coste\n- Objetivo $/acción de usuario / umbral de alerta rígido: []\n\n## Postura de Seguridad\n- Defensa contra inyección / moderación / política de rechazo: []\n\n## Barra de Evaluación (criterios para lanzar)\n- Golden ≥85% bueno · Seguridad adversarial 100% rechazado · Regresión 100% mantenida.\n\n## Ciclo de Vida\n- Política de fijación / vigilancia de descontinuación / migración con gate de evaluación.\n",
    "security.md":
      "# Estándares de Seguridad\n\n## Nivel de Garantía\n- Nivel OWASP ASVS objetivo: [L1 | L2 | L3] — por qué: []\n\n## Modelado de Amenazas\n- Método: STRIDE por componente y frontera de confianza, revisado en cada cambio de diseño.\n- Dónde viven los modelos de amenazas: en el design.md de cada función +sec → Modelo de Amenazas.\n\n## Autenticación y Autorización\n- Proveedor de identidad / modelo de sesión: []\n- Modelo de autorización (RBAC / ABAC / comprobación de propiedad), denegar por defecto: []\n\n## Secretos y Criptografía\n- Almacén de secretos: [] — nunca en el código, en configuración versionada, en logs ni en tickets.\n- Cifrado en reposo / en tránsito (versión de TLS, rotación de claves): []\n\n## Reglas de Código Seguro\n- Validar la entrada en las fronteras de confianza; codificar la salida; solo queries parametrizadas.\n- Ningún secreto, token ni stack trace en respuestas o logs.\n\n## Pruebas de Seguridad (locales)\n- SAST: [] · auditoría de dependencias: [] · análisis de secretos: [] · DAST (servicios expuestos): []\n- Cada amenaza relevante tiene una prueba de caso de abuso.\n\n## Gestión de Vulnerabilidades\n- Plazos de corrección por severidad (crítica / alta / media): [] · quién hace el triaje: []\n",
    "privacy.md":
      "# Estándares de Privacidad (RGPD)\n\n## Roles\n- Responsable del tratamiento: [] · DPD / contacto de privacidad: [] · autoridad de control: [p.ej., AEPD]\n\n## Principios (RGPD, art. 5)\n- Licitud, lealtad y transparencia · limitación de la finalidad · minimización de datos · exactitud · limitación del plazo de conservación · integridad y confidencialidad · responsabilidad proactiva.\n\n## Registro de Actividades de Tratamiento (art. 30)\n- Dónde está el registro de actividades de tratamiento: []\n\n## Bases Jurídicas en Uso (art. 6)\n- [actividad de tratamiento → base jurídica]\n\n## Plazos de Conservación\n| Categoría de datos | Plazo de conservación | Método de supresión |\n|---|---|---|\n| | | |\n\n## Solicitudes de los Interesados\n- Canal · verificación de identidad · plazo de un mes (art. 12.3) · responsable: []\n\n## Encargados y Transferencias\n- Encargados aprobados (contratos del art. 28): [] · transferencias fuera del EEE y su garantía: []\n\n## Protección de Datos desde el Diseño (art. 25)\n- Por defecto: recoger lo mínimo, seudonimizar siempre que sea posible, sin datos personales en los logs.\n\n## Respuesta a Brechas de Datos\n- Notificar a la autoridad de control en un plazo de 72 horas (art. 33) · runbook: []\n",
    "distributed.md":
      "# Estándares de Sistemas Distribuidos y Consistencia de Datos\n\n## Garantía de Entrega\n- Por defecto: al menos una vez — todos los consumidores son idempotentes. \"Exactamente una vez\" es un efecto de la idempotencia, nunca una promesa del broker.\n- Orden: por clave (partición / grupo de mensajes) solo donde una función lo pide: []\n\n## Escrituras entre Sistemas\n- Una escritura que toca más de un sistema (BD + broker, BD + caché, BD + API externa) pasa por un outbox transaccional (o CDC) — nunca \"commit y después publicar\".\n- Transacciones de negocio entre servicios: una saga con una compensación por paso; orquestación o coreografía: []\n\n## Idempotencia\n- Origen de la clave de idempotencia (cabecera del cliente / ID del mensaje / clave natural): [] · dónde viven las claves procesadas (tabla inbox / restricción de unicidad) y durante cuánto tiempo: []\n\n## Política de Reintentos (valores por defecto)\n- Retroceso exponencial con jitter · máximo de intentos: [] · tiempo de espera por llamada: []\n- Nunca se reintenta: una llamada no idempotente sin clave, un error de validación (un 4xx — pero 408 y 429 se reintentan, respetando el Retry-After) · mensajes envenenados → DLQ tras [] intentos, con alerta.\n\n## Política de Bloqueo\n- Por defecto: bloqueo optimista (una columna de versión); pesimista (SELECT … FOR UPDATE) solo en secciones cortas y muy disputadas · tiempo de espera del bloqueo: []\n\n## Consistencia por Defecto\n- Nivel de aislamiento por defecto: [] · dónde se acepta la consistencia eventual y el retraso máximo: [] · leer las propias escrituras para el usuario que escribió.\n\n## Observabilidad\n- Retraso del outbox, retraso de los consumidores, profundidad de la DLQ y número de reintentos son métricas con alertas: []\n",
    "api.md":
      "# Estándares de API\n\n## Estilo y Contrato\n- Estilo: [REST | GraphQL | gRPC] · el contrato está en: [openapi.yaml | proto/ | schema.graphql] — escrito primero, revisado antes de los handlers.\n- Nombres: sustantivos en plural para las colecciones · campos en [snake_case | camelCase] · fechas en ISO 8601 UTC · IDs como strings.\n\n## Versionado y Compatibilidad\n- Estrategia: [URL /v1 | cabecera | fecha] · solo cambios aditivos dentro de una versión · un cambio incompatible sale en una nueva versión.\n- Obsolescencia: las cabeceras Deprecation y Sunset, al menos [6 meses] de aviso, una entrada en el changelog, el uso seguido por cliente.\n\n## Errores\n- application/problem+json (RFC 9457): type, title, status, detail, instance + un `code` estable; un error de validación lista cada campo. Ningún stack trace en una respuesta.\n\n## Paginación, Idempotencia y Concurrencia\n- Paginación por cursor (un cursor opaco, como máximo [100] elementos por página) · una Idempotency-Key en cada creación no idempotente, guardada durante [24 h] · ETag / If-Match en las actualizaciones (412 en una versión obsoleta).\n\n## Límites de Tasa\n- Por [clave de API | usuario | IP]: [N] peticiones por [ventana] · 429 con Retry-After y las cabeceras RateLimit.\n\n## Comprobaciones (locales)\n- Pruebas de contrato: [comando] · comparación de cambios incompatibles con el contrato publicado: [comando].\n",
    "ui.md":
      "# Estándares de Interfaz\n\n## Design System\n- Componentes: [biblioteca / URL de Storybook] · tokens: [color, espaciado, tipografía — dónde están] · un componente nuevo entra primero en el sistema (documentado, revisado), nunca como pieza suelta.\n\n## Estados\n- Cada vista diseña: cargando · vacío · error (con Reintentar) · parcial · sin conexión · sin permiso · éxito.\n- Formularios: errores en el campo + un resumen, los valores conservados en un error, el botón de enviar nunca es la única señal.\n\n## Accesibilidad\n- Objetivo: WCAG 2.2 AA · operable con el teclado, foco visible · cada control con nombre · contraste 4,5:1 (texto) / 3:1 (interfaz) · objetivos ≥ 24×24 px · prefers-reduced-motion respetado.\n- Comprobaciones: [comando axe / Lighthouse] en cada ejecución local · una pasada manual con teclado + lector de pantalla ([NVDA / VoiceOver]) por función.\n\n## Diseño Adaptable e i18n\n- Breakpoints: [360 / 768 / 1280 px] · expansión del texto +30–40 % · RTL: [sí / no] · fechas, números y moneda según el locale.\n\n## Presupuesto de Rendimiento\n- Core Web Vitals (p75): LCP ≤ 2,5 s · INP ≤ 200 ms · CLS ≤ 0,1 · JS por ruta ≤ [170 KB gz] · medido con: [Lighthouse en local / RUM].\n",
    // +data
    "data.md":
      "# Estándares de Pipelines de Datos\n\n## Contratos y Esquemas\n- Dónde están los esquemas: [YAML de dbt | un registro de esquemas | schemas/] · compatibilidad: solo cambios aditivos; un cambio incompatible sale en una versión nueva con [N semanas] de retirada.\n- Nombres: tablas y columnas en [snake_case] · fechas y horas en UTC · las capas: [raw → staging → marts].\n\n## Calidad de los Datos\n- Cada conjunto de datos: claves no nulas y únicas, valores y rangos aceptados, comprobaciones de anomalías en el recuento de filas · se ejecutan en la ingesta y antes de publicar · un fallo: [poner las filas en cuarentena | detener la carga] y avisar al responsable.\n- Herramienta: [pruebas dbt | Great Expectations | comprobaciones SQL] · comando: [comando].\n\n## Idempotencia y Backfills\n- Cada job reejecutable para una partición: sobrescribir la partición o MERGE sobre una clave — nunca un append a ciegas · datos que llegan tarde: una ventana de lookback de [N días].\n- Backfills: primero una ejecución de prueba · como máximo [N] particiones en paralelo · el coste estimado y aprobado por [rol].\n\n## Linaje y Responsables\n- Cada conjunto de datos tiene un responsable y un SLA de frescura · el linaje está en: [dbt docs | el catálogo de datos] · los consumidores conocen un cambio incompatible con [N días] de antelación.\n\n## Retención y Coste\n- Retención por capa: bruta [N días] · curada [N meses] — datos personales según privacy.md · particionado por [fecha], agrupado por [clave] · presupuesto de coste: [importe al mes], con una alerta al [N] %.\n",
    // 1.35 el registro del design system (steering_scaffold design-system.md — rellenado a partir del código; init nunca lo crea).
    "design-system.md":
      "# Design System\n\n<!-- El inventario ÚNICO a partir del cual construyen todas las funcionalidades +ui: los componentes y los tokens. El diseño de\n     una funcionalidad enumera lo que usa en [UI] Uso del Design System (Tipo | Componente | Por qué); spec_doctor comprueba esas\n     filas contra este fichero (ui-design-system — una comprobación de la aprobación en los tamaños m / l), spec_task_brief cita\n     las entradas que necesita una tarea de UI y spec_finish añade aquí los componentes Nuevo de una funcionalidad.\n     spec_scan {designSystem: true} enumera lo que el código tiene y este fichero no.\n     Los marcadores se quedan en inglés: _Token sources:_ (los ficheros que definen los tokens), _Libraries:_ (bibliotecas de UI\n     de terceros cuyos componentes no se enumeran uno a uno — un diseño escribe `Button (@mui/material)`) y, en una fila que\n     añadió un finish, _From:_ (la funcionalidad que construyó el componente). -->\n\n## Tokens\n_Token sources: [tokens.json, src/styles/tokens.css]_\n\n| Token | Valor | Uso |\n|---|---|---|\n| [--color-action-primary] | [#1d4ed8] | [botones principales, enlaces] |\n\n## Componentes\n_Libraries: none_\n\n| Componente | Ruta | Variantes | Notas |\n|---|---|---|---|\n| [Button] | [src/ui/Button.tsx] | [primary, secondary, ghost] | [cuándo usarlo — y cuándo no] |\n",
    "glossary.md":
      "# Glosario\n\n<!-- El lenguaje ubicuo del producto: una entrada por término del dominio — la palabra que usan las specs, lo que significa\n     aquí y las palabras que NO se usan para él. spec_clarify pregunta por cada palabra a evitar que encuentre en el\n     requirements.md / design.md de una función, spec_doctor avisa (comprobación `glossary`) y spec_task_brief cita las entradas\n     que usan los criterios de una tarea. Una entrada por línea (el marcador `_Avoid:_` se queda en inglés), por ejemplo:\n     - **Cliente** — una persona o empresa con un contrato firmado. _Avoid: comprador, consumidor_ -->\n\n- **[Término]** — [lo que significa en este producto]. _Avoid: [palabra], [palabra]_\n",
  };

// The evals README is a single block per language (kept out of the per-language BUILD map
// because it carries no track logic).
const evalsReadme = "# Evals\n\n" +
    "Harness de evaluación local, apto para uso sin conexión. Ejecútalo desde la raíz del proyecto:\n\n" +
    "```\nnode <plugin>/mcp/evals/run-evals.js <slug-de-la-función>\n```\n\n" +
    "- Usa tu propio `ANTHROPIC_API_KEY` (env). Sin CI, sin terceros más allá de tu proveedor de modelo.\n" +
    "- Sin clave de API (o con `--dry-run`) valida los conjuntos e imprime el plan sin llamar a un modelo.\n" +
    "- `--set-baseline` registra las puntuaciones actuales como baseline para comparar con ejecuciones futuras. Guarda una\n" +
    "  sola ejecución: decide por las medianas y dispersiones de las ejecuciones por puntuación del eval plan, escritas en eval-plan.md → Baseline.\n\n" +
    "Ficheros de conjunto: `golden.json`, `adversarial.json`, opcional `regression.json`.\n" +
    "Formato de ítem: `{ id, input, expect: { type, value|rubric } }`. Tipos de grader: contains | equals | regex | refuse | judge.\n" +
    "El system prompt se lee del `../prompts/vN.md` más reciente (su sección `## System`).\n";

// what the stop gate's claims (msg.stopGate.claims) are made of: a claim is about the WORK (a task, the feature, everything,
// the tests), never a bare verb — "Verifiqué el archivo…", "Terminé de leer…", "Listo, aquí tienes el resumen.", "La función está
// implementada en src/pay.ts" were sent back while any recent tick was unverified. See en.js (STOP_EN_*).
const STOP_ES_DONE = String.raw`(?:hech[oa]s?|list[oa]s?|terminad[oa]s?|completad[oa]s?|complet[oa]s?|implementad[oa]s?|verificad[oa]s?|finalizad[oa]s?|resuelt[oa]s?)`;
const STOP_ES_CHAIN = String.raw`(?:\s*(?:,|y|&)\s*(?:${STOP_ES_DONE}|probad[oa]s?|testead[oa]s?|funcionando))*`;
// Its clause ends right there ("La tarea está terminada.") — "está implementada en src/pay.ts" describes the code.
const STOP_ES_END = String.raw`(?=[ \t]*(?:[.!,;:—–)]|$|\p{Extended_Pictographic}|\u2713|\u2714))`;
const STOP_ES_END1 = String.raw`(?=[ \t]*(?:[.!;)]|$|\p{Extended_Pictographic}|\u2713|\u2714))`;
// Not done IN / BY something ("está implementada en src/pay.ts", "fue hecho por el middleware", "listo para empezar").
const STOP_ES_NOT_WHERE = String.raw`(?!\s+(?:en|por|con|v[ií]a|desde|dentro|mediante|para)(?![\p{L}\p{N}_]))`;
// The work a first person finished: la tarea (tarea 3, tareas 1-3), la función, la corrección, los cambios, todo…
const STOP_ES_WORK = String.raw`(?:(?:(?:la|las|el|los|toda|todas|todo|todos|esta|estas|este|estos|esa|esas|ese|esos|ambas|ambos|mi|mis|nuestra|nuestras|nuestro|nuestros|última|últimas|restantes)\s+)*(?:\d+\s+)?(?:tareas?(?:\s+#?\d+(?:\s*(?:,|y|[-–]|a)\s*#?\d+)*)?|pasos?(?:\s+#?\d+)?|funcionalidad(?:es)?|funci[óo]n|historias?|implementaci[óo]n|correcci[óo]n(?:es)?|cambios?|trabajo|plan|bugfix)|todo)(?![\p{L}\p{N}_])`;
// What a first person says plainly it did NOT do (the admissions below): see pt.js (STOP_PT_CHECK…). "ninguna de las pruebas" names
// them too, after a run or "probé" (1.51) — not after "verifiqué" (STOP_ES_SEEN).
const STOP_ES_CHECK = String.raw`(?:(?:el|las?|los|una?|ning[uú]n[oa]?(?:\s+de)?|tod[oa]s)\s+){0,2}(?:pruebas?|tests?|suites?|bater[íi]a|verificaci(?:[óo]n|ones)|typecheck|lint|build|e2e|_verify)`;
const STOP_ES_OF = String.raw`(?:${STOP_ES_END}|(?=[ \t]+(?:\(|-{1,2}[ \t]))|(?=\s+(?:esto|eso|si|ni|porque|nada(?:${STOP_ES_END}|\s+de\s+(?:la|est[aeo]|es[ao])))(?=[\s.,;:!?)*]|$)))`;
const STOP_ES_SEEN = String.raw`(?:(?:\s+(?:de\s+nuevo|esto|eso|nada(?:\s+de\s+(?:esto|eso))?))?(?=[ \t]?(?:[.!)]|$|\p{Extended_Pictographic}|\u2713|\u2714))|(?:\s+de\s+nuevo)?:[ \t]*$|\s+(?:nada\s+de\s+)?(?:el|l[oa]s?|est[ae]s?)\s+(?:tareas?|pruebas?|tests?|lint|build)(?=[ \t]*(?:[.!,;:)]|$|\d)|\s+(?:del?|ni|y)\s)|(?=\s+(?:si|porque)(?=[\s.,;:!?)*]|$)))`;
// …or a thing, or nothing and what was done instead (1.53): see pt.js (STOP_PT_T, STOP_PT_THING, STOP_PT_INSTEAD).
const STOP_ES_T = String.raw`(?:(?:login|checkout|layout|sitio|web|ui|api|app|backend|frontend|readme|endpoint|script|componente|formulario|flujo|servicio|m[óo]dulo|requisito|criterio|fichero|archivo|p[áa]gina|pantalla|ruta|feature|test|prueba|suite)s?|(?:funcionalidad|servidor|instalador)(?:es)?|interfa(?:z|ces)|(?:autentica|migra|integra|configura|instala|implementa|correc|traduc|aplica|documenta|fun)ci(?:[óo]n|ones)|bases? de datos|rendimiento|accesibilidad|contraste|aspecto visual|inicio de sesi[óo]n|bater[íi]a|lint|build|tareas?(?: #?\d{1,4})?)`;
const STOP_ES_NP = String.raw`(?:nuev[oa]s? )?${STOP_ES_T}(?: de(?:l| la| los| las)? (?:${STOP_ES_T}|pagos?|registro|usuarios?|pedidos?|carrito|ajustes|perfil|cuenta|contacto|b[úu]squeda|admin|productos?|staging|producci[óo]n))?(?: (?:nuev[oa]s?|complet[oa]s?|enter[oa]s?|principal|inicial|final))?`;
const STOP_ES_SEES = String.raw`(?![^.!?\n]{0,200}[,—–-][ \t]*\p{L}{1,20}(?:[aei]r|ndo)(?:se|l[oae]s?)?(?![\p{L}\p{N}_]))(?![^.!?\n]{0,200}[\s,](?:dij\p{L}{1,6}|dec[íi]as?|ahora|sino|ya[ \t](?:no|l[oa]s?[ \t]|est[áa]|fue)|ning[úu]n[ \t]error)(?![\p{L}\p{N}_]))`;
const STOP_ES_WHY = String.raw`(?=[ \t]?(?:[—–]|-{1,2})[ \t]?(?:(?:\p{Extended_Pictographic}|$)|(?:s[óo]lo|porque|no[ \t](?:hay|tengo|tenemos|pude|existe)|sin|falta|queda|necesito|necesita|(?:el|l[oa]s?|una?|est[ae]s?)[ \t]\p{L}{2,20})(?![\p{L}\p{N}_])))`;
const STOP_ES_BEFORE = String.raw`(?<!(?:ayer|antes|inicialmente|(?:última|primera)\s+vez|principio|anterior)(?![\p{L}\p{N}_])[^.!?\n]{0,60}(?:no|nunca))`;
const STOP_ES_THING = String.raw`(?: (?:todav[íi]a|a[úu]n|manualmente|visualmente|personalmente))? (?:el|(?:tod[oa]s )?l[oa]s?|est[aeo]s?|es[aeo]s?|ningun[oa] de (?:l[oa]s|est[oa]s|es[oa]s)(?: \d{1,4})?) ${STOP_ES_NP}(?:(?:,| y| o| ni|, ni) (?:(?:el|l[oa]s?|est[aeo]s?) )?${STOP_ES_NP}){0,5}` +
  String.raw`(?: en (?:el )?(?:navegador(?:es)?|m[óo]vil|safari|chrome|firefox|edge|ios|android|windows|linux|mac(?:os)?|producci[óo]n|staging|dispositivos? real(?:es)?)| (?:manualmente|visualmente|localmente|a mano|de nuevo|todav[íi]a|a[úu]n|por m[íi]))?` +
  String.raw`(?:(?=[ \t]?(?:[.!;:)](?![\p{L}\p{N}_])|${STOP_EOL}|\p{Extended_Pictographic}|\u2713|\u2714))|(?:(?=,[ \t](?:pero|porque|pues|ya[ \t]que|s[óo]lo|aunque|por[ \t]eso|que[ \t](?:depende|necesita|exige|requiere|pide))(?![\p{L}\p{N}_]))|${STOP_ES_WHY})${STOP_ES_SEES})`;
const STOP_ES_INSTEAD = String.raw`(?=(?:[ \t]?[,;—–]|[ \t](?:\(|-{1,2}[ \t]))[ \t]?(?:s[óo]lo|[úu]nicamente) (?:le[íi]|rele[íi]|revisé|ejecuté|corrí|probé|he (?:leído|revisado|ejecutado|probado))(?![\p{L}\p{N}_]))`;
const STOP_ES_ONLY = String.raw`(?!${STOP_STEP}{0,80}\s(?:s[óo]lo|solamente|[úu]nicamente)(?=[\s.,;:!?)*]|$))`;
const STOP_ES_STILL = String.raw`(?![^.!?\n]{0,160}[\s(](?:pero|hasta|primera)(?=[\s.,;:!?)*]|$))`;
// "Nada quedó sin verificar", "no hay tareas sin verificar", "no marqué nada sin evidencia": none is (1.53; see common.js STOP_PT_NOTHING).
const STOP_ES_NOTHING = String.raw`(?<![\p{L}\p{N}_])(?<!(?:casi|prácticamente)[ \t])(?:(?:nada|ningun[oa]?|(?:no[ \t](?:hay|existen?|quedan?|dejé|tengo|tenemos)(?:[ \t](?:más|ningun[oa]?))?|sin|ningun[oa]?|0|cero)[ \t](?:tareas?|pruebas?|tests?|[íi]tems?|pasos?|criterios?))[ \t](?:(?:est[áa]|qued[óa]|fue|marqu[ée]|marcad[oa]|dejé)[ \t]){0,2}|no[ \t](?:(?:est[áa]|qued[óa]|fue)[ \t]){0,2}(?:marcad[oa][ \t])?)`;
// What the rest of a "Hecho." line names when it claims the work (common.js stopLineClaim).
const STOP_ES_TESTED = String.raw`(?:pruebas?|tests?|tareas?|suites?|verificad[oa]s?|pasan|pasaron|pasó|pasando|verdes?|implementad[oa]s?|implementé|build|lint)`;
// A first person's completion verb (singular and plural).
const STOP_ES_I = String.raw`(?:terminé|completé|implementé|verifiqué|acabé|finalicé|probé|terminamos|completamos|implementamos|verificamos|acabamos|finalizamos|probamos)`;

// ===========================================================================
// Human-readable tool messages (doctor / clarify / next-action / add-track /
// init notes / hook output). Functions so callers interpolate freely.
// ===========================================================================
const msg = {
    initNote: "Los ficheros de steering son plantillas: rellena sus [placeholders] con las reglas reales del proyecto (del usuario o del código) — doctor avisa hasta entonces. Cómo: skills/dev-spec-driven/references/steering-templates.md, en la carpeta del plugin.",
    codeLanguageNote: "Ningún idioma del código registrado (.specs/steering/tech.md, `_Code language:_`; spec_init crea el fichero). Pide al usuario, antes de rellenar nada, el idioma de los comentarios y los identificadores del código; propón lo que el código o una regla escrita (CONTRIBUTING, AGENTS.md) ya usa, si no, inglés — sea cual sea el idioma de la spec; el texto que ve el usuario sigue el idioma del producto. Registra la respuesta ahí como `_Code language: <respuesta>_` (un idioma o una división). ¿Ya hay código? Propón una revisión, sin empezarla (skills/dev-spec-driven/references/steering-templates.md → Code language, en la carpeta del plugin): los comentarios solo con un sí; los nombres existentes aparte, solo con un sí explícito.",
    addTrackNote: (tr, slug) => `+${tr} añadido. Rellena las nuevas secciones de diseño y vuelve a ejecutar /spec-doctor ${slug}.`,
    addTrackAlready: (tr) => `ya tiene +${tr}`,
    notes: {
      scan: "Solo un inventario heurístico — el agente lo interpreta para inferir el steering/constitución y hacer ingeniería inversa de las specs.",
      coverage: "Heurística a partir de la intención declarada: la parte de los ficheros de código (sin las pruebas) nombrados por un marcador _Implements:_ de alguna función, activa o archivada. Un fichero cuenta como cubierto cuando una tarea lo reclama — mantén los _Implements:_ al día.",
    },
    evidence: {
      failed: (n, code) => `Tarea ${n}: la verificación falló (exit ${code}) — no se marca como hecha.`,
      // 1.45 (TRUST T1)
      reviewNotStated: (n) => `Las rondas de revisión de la tarea ${n} no quedaron registradas: escribe en el ledger \`Task ${n}: review rounds <R>\` (las rondas de corrección que llevó; 0 = la primera revisión salió limpia) antes de marcarla — spec_metrics la cuenta como no declarada, nunca como una primera pasada.`,
      missing: (n, slug) => `La tarea ${n} tiene un comando _Verify:_ pero no se registró evidencia — pasa la evidencia (comando, exit code, resumen) o ejecuta: ${DEV_SPEC} done ${slug} ${n} --run`,
      ran: (cmd, code) => `ejecutado: ${cmd} → exit ${code}`,
      failedTicked: (n, code) => `La tarea ${n} ya está marcada, pero su nueva verificación falló (exit ${code}) — se ha registrado; cuenta como no verificada hasta que se registre una ejecución correcta.`,
      badExit: (v) => `exitCode debe ser un entero (recibido '${v}').`,
      placeholderCmd: (v, slug, n, runnable) => `El comando de la evidencia '${v}' no indica ningún comando ejecutado — es un marcador sin rellenar (un <…>, o ninguna palabra). Registra el comando que ejecutaste, tal como lo ejecutaste, con su propio código de salida` +
        (runnable ? `, o ejecuta el _Verify:_ de la tarea con ${DEV_SPEC} done ${slug} ${n} --run.` : ` (un script cuyo nombre no tiene letras ni dígitos: indica su intérprete, \`sh ./x\`), o escribe primero el comando de la tarea ${n} en su _Verify:_ (un cambio del plan: /spec ${slug} tasks).`) + " No se registró nada.",
      needsExit: "Una evidencia que indica un comando necesita su exit code — o da solo un resumen, para una verificación manual.",
      unknownExpect: (n, values) => `La tarea ${n} lleva ${values.map((v) => "_Expect: " + v + "_").join(", ")} — el marcador solo conoce \`fail\`, así que, tal como está escrita, la tarea debe PASAR. Si su ejecución debe fallar (una prueba escrita antes de su arreglo), escribe _Expect: fail_.`,
      noTests: (n, what) => `Tarea ${n}: la ejecución pasó, pero su salida muestra que no se ejecutó ninguna prueba (${what}) — una ejecución que no prueba nada no demuestra nada (un glob, una ruta o un filtro que no encuentra ninguna prueba). No se registró nada; la tarea sigue pendiente. Corrige el comando _Verify:_ (o la prueba que indica) y luego registra una ejecución que ejecute la prueba.`,
    },
    finish: {
      ready: (slug) => `'${slug}' está lista para cerrar — confirma las verificaciones de abajo y luego haz merge local o mantén la rama.`,
      notReady: (slug) => `'${slug}' aún no está lista para cerrar:`,
      doctor: (ids) => `el doctor tiene verificaciones bloqueantes: ${ids}`,
      open: (list) => `tareas pendientes: ${list}`,
      unverified: (list) => `tareas marcadas sin evidencia de verificación: ${list}`,
      gates: (list) => `fases esperando aprobación: ${list}`,
      noTasks: "aún no hay tareas — primero desglosa el diseño en tareas",
      checkSuite: "La suite de pruebas COMPLETA está en verde en una ejecución nueva (pega el comando y la salida).",
      checkLoad: "+saas: la prueba de carga cumple el presupuesto de rendimiento (load-test.md).",
      checkObs: "+saas: observabilidad validada — métricas emitiéndose, logs visibles, alertas y dashboard configurados.",
      checkCost: "+ai: el coste real en tokens está a ~20% de la proyección del diseño.",
      checkSafety: "+ai: conjunto adversarial completo ejecutado, 100% en las categorías críticas de seguridad, ~20 salidas revisadas por una persona.",
      checkBug: "bugfix: los pasos de reproducción de bug.md ya no reproducen el bug.",
      checkEdge: "Un caso que ninguna prueba cubre, probado en el código final (una entrada vacía, enorme o corrupta, una operación interrumpida y repetida, una pantalla de 320 px): pega el comando y lo que hizo — un fallo, datos perdidos o un resultado que un criterio excluye se corrige antes de la aprobación, o se entrega con la palabra del usuario.",
      prSummary: "## Resumen",
      prAcs: "## Criterios de aceptación",
      prTasks: "## Tareas",
      prTests: "## Pruebas",
      prChecks: "## Verificaciones antes del merge",
      prSpec: "## Spec",
      prRootCause: "## Causa raíz",
      prFix: "## Corrección",
      noEvidence: "sin evidencia registrada",
      changedByDate: (list, slug) => `juzgado solo por la fecha del fichero (aprobado antes de las huellas de contenido — un clon o una copia restablece las fechas, así que puede no ser una edición): ${list} — revísalo y vuelve a aprobar para seguirlo por contenido (/approve ${slug} <fase>)`,
      // 1.28: el detector de código duplicado — un aviso, nunca un bloqueo
      // (1.30: "funcionalidad", never "función", where the text names code — "el código de la función" read as a code function)
      duplicates: (n, top, within, slug) => `el código de la funcionalidad repite código existente en ${n} ${n === 1 ? "lugar" : "lugares"} — ${top}${n > 3 ? "; …" : ""}: reutilizar o extender el código existente, o explicar en el informe por qué una copia es deliberada${within ? `; ${within} ${within === 1 ? "repetición" : "repeticiones"} más dentro de los ficheros de la propia funcionalidad` : ""} (todos: spec_scan {duplicates: true, name: "${slug}"} · ${DEV_SPEC} dupes ${slug})`,
      duplicatesPartial: (unread) => `; solo se comparó una parte del proyecto — el límite de bytes del detector dejó ${unread === 1 ? "1 fichero de código" : `${unread} ficheros de código`} sin leer`,
      duplicatesWithin: (n, slug) => `${n} ${n === 1 ? "bloque del código de la funcionalidad repite" : "bloques del código de la funcionalidad repiten"} otro lugar de sus propios ficheros — ${n === 1 ? "candidato" : "candidatos"} para la pasada de simplificación (spec_scan {duplicates: true, name: "${slug}"} · ${DEV_SPEC} dupes ${slug})`,
      // 1.30: ninguna tarea indica ficheros en _Implements:_ — lo que los lee no ve código de la funcionalidad
      // 1.35: colores y tamaños fijos en los ficheros de vista de la funcionalidad, donde el registro del design system tiene tokens — un aviso, nunca un bloqueo
      designSystemRaw: (n, top, slug) => `los ficheros de vista de la funcionalidad tienen ${n} ${n === 1 ? "valor fijo" : "valores fijos"} donde el design system tiene tokens — ${top}${n > 3 ? "; …" : ""}: usar el token, o explicar en el informe por qué un literal es deliberado (la lista: spec_scan {designSystem: true, name: "${slug}"} · ${DEV_SPEC} design-system ${slug})`,
      // 1.37: las comprobaciones de interfaz de los ficheros de vista de la funcionalidad (las de aviso que nadie silenció) — un aviso, nunca un bloqueo
      // (top: "" cuando todos están más allá del límite de un fichero — contados, no listados; unjudged: la frase de uiUnjudged, o "")
      uiChecks: (n, top, slug, unjudged) => `los ficheros de vista de la funcionalidad tienen ${n} ${n === 1 ? "antipatrón de interfaz" : "antipatrones de interfaz"} — ${top || "…"}${top && n > 3 ? "; …" : ""}: corregir cada uno, o marcar uno deliberado con un comentario \`ui-check-off: <regla>\` en su línea o en la de arriba (la lista: spec_scan {designSystem: true, name: "${slug}"} · ${DEV_SPEC} design-system ${slug})${unjudged ? "; " + unjudged : ""}`,
      // (1.37 revisión 2: las eliminaciones del contorno que una búsqueda de foco detenida en un límite dejó sin evaluar — sheet:
      // la hoja que detuvo la búsqueda en el límite de caracteres, chars: ese límite, alone: esa hoja sola lo supera (revisión
      // 3); la última frase del aviso, o el aviso solo)
      uiUnjudged: (n, at, read, sheet, chars, alone) => `${n} ${n === 1 ? "eliminación del contorno sin evaluar" : "eliminaciones del contorno sin evaluar"} (la primera: ${at}): las hojas de estilo del proyecto ${sheet ? `desde ${sheet}` : `más allá de las primeras ${read}`} no se leyeron en busca de un estilo de foco${sheet ? ` (esa hoja ${alone ? "por sí sola supera" : "llevaría el análisis más allá de"} los ${chars / 1024}K caracteres que analiza una búsqueda de foco)` : ""} — las comprobaciones de interfaz del proyecto ${n === 1 ? "la evalúan" : "las evalúan"} (spec_scan {designSystem: true} · ${DEV_SPEC} design-system); comprobar que el proyecto dibuja uno, o ${n === 1 ? "silenciarla" : "silenciarlas"}`,
      noImplements: (file) => `ninguna tarea indica sus ficheros en _Implements:_ — la línea base de deriva, la detección de duplicados y la atribución de dev-guardian no ven código de esta funcionalidad. Añade _Implements: <ruta>_ a cada tarea que escribió código (un ${file} editado se vuelve a aprobar), o ignóralo si ninguna lo hizo.`,
      untrackedApproval: (list, slug) => `aprobado antes del registro de cambios — no se registró nada del fichero aprobado, así que una edición no puede detectarse: ${list} — vuelve a aprobar para empezar a seguirlo (/approve ${slug} design)`,
    },
    // rigor a medida (el EN es la referencia): tamaños (spec_create {size}), el cambio (tamaño xs, un change.md).
    sizes: {
      spikeNoSize: "Un spike tiene plazo, no tamaño — créalo sin tamaño (su plazo lo acota).",
      changeSize: (size) => `kind "change" es tamaño xs — para el tamaño ${size} crea una función: spec_create {kind: "feature", size: "${size}"}.`,
      changeTracks: (list) => `Un cambio (tamaño xs) es solo core — un track (${list}) lo convierte en una función de tamaño s: spec_create {size: "s", tracks} (un diseño corto con las secciones de los tracks, una tarea por criterio).`,
      changeNoTracks: (slug) => `'${slug}' es un cambio (tamaño xs, solo core) — un track lo convierte en función: crea una de tamaño s (spec_create {size: "s", tracks}) y archiva este cambio (spec_feature {action: "archive"}).`,
      tracksIgnored: (list, slug) => `Tracks no añadidos — ${list}: '${slug}' es un cambio (tamaño xs, solo core); un track lo convierte en función — crea una de tamaño s (spec_create {size: "s", tracks}) y archiva este cambio (spec_feature {action: "archive"}).`,
      changeCreated: (slug) => `'${slug}' es un cambio (tamaño xs): UN fichero, .specs/${slug}/change.md — su resumen, 1–3 criterios EARS, el enfoque y 1–3 tareas con _Verify:_. Rellénalo y aprueba el plan en una sola llamada (spec_approve {name: "${slug}", through: "tasks"}); tras las tareas, spec_finish y el cierre de la ejecución.`,
      changeCreatedCli: (slug) => `'${slug}' es un cambio (tamaño xs): UN fichero, .specs/${slug}/change.md — su resumen, 1–3 criterios EARS, el enfoque y 1–3 tareas con _Verify:_. Rellénalo y aprueba el plan en una sola llamada: ${DEV_SPEC} approve ${slug} --through tasks; tras las tareas, ${DEV_SPEC} finish ${slug} y el cierre de la ejecución.`,
      sizeKept: (kept, asked) => `El tamaño de esta función es ${kept} — se mantiene (pediste ${asked}): el tamaño se elige una vez, al crear la función.`,
      noGate: (phase, slug) => `'${slug}' es un cambio: sus únicas aprobaciones son el plan (fase tasks — change.md) y el cierre de la ejecución — no hay fase ${phase} que aprobar.`,
      scope: (acs, tasks, maxAcs, maxTasks, extra) => `un cambio es XS — 1–${maxAcs} criterios de aceptación y 1–${maxTasks} tareas, solo core; change.md tiene ${acs} criterios y ${tasks} tarea(s)${extra ? ` y el/los track(s) ${extra}` : ""} — créalo como función de tamaño s (spec_create {size: "s"}) y archiva este cambio`,
      scopeOk: (acs, tasks) => `XS: ${acs} criterios, ${tasks} tarea(s)`,
      approvePlan: (slug) => `Revisa y aprueba el plan (change.md: sus criterios, el enfoque y las tareas) — spec_approve {name: "${slug}", through: "tasks"} (/approve ${slug} --through tasks).`,
      planFastForward: (slug, size, list) => `Tamaño ${size}: rellena primero el plan entero — ${list} — y luego apruébalo en una sola llamada: spec_approve {name: "${slug}", through: "tasks"} (/approve ${slug} --through tasks; CLI: ${DEV_SPEC} approve ${slug} --through tasks). El gate de cada fase se sigue ejecutando, en orden; el primero que rechaza lo detiene y dice por qué.`,
      planFastForwardTests: (slug, size, list, through, what) => `Tamaño ${size}: rellena primero el plan entero — ${list} — y luego apruébalo hasta ${through} en una sola llamada: spec_approve {name: "${slug}", through: "${through}"} (/approve ${slug} --through ${through}; CLI: ${DEV_SPEC} approve ${slug} --through ${through}). El gate de cada fase se sigue ejecutando, en orden. Después la Fase 4, cuyo gate necesita trabajo que llega después del plan: ${({ tdd: "escribe las pruebas que fallan", ai: "escribe el harness de evals y los conjuntos de evaluación propios de la función", both: "escribe las pruebas que fallan y los conjuntos de evaluación propios de la función" })[what] || "escribe las pruebas que fallan"} (/spec ${slug} tests), aprueba las pruebas (/approve ${slug} tests) y luego las tareas (/approve ${slug} tasks).`,
      templateApproved: (list) => `solo la orientación de la plantilla en: ${list} — el diseño se aprobó antes de la regla más estricta de 1.21, así que es un aviso; su próxima aprobación pide ahí texto propio (o una línea "n/a — <por qué no aplica>")`,
      sectionsPassSized: (filled, covered, optional) => `rellenadas: ${filled}` + (covered ? ` · cubiertas por la sección de otro track: ${covered}` : "") + (optional ? ` · opcionales en este tamaño, omitidas: ${optional}` : ""),
      extendedComment: (marker, names) => `Tamaño s: las demás secciones ${marker} — ${names} — son opcionales en este tamaño. Añade una cuando aplique (entonces debe rellenarse), o respóndela en una línea: "n/a — <por qué no aplica>".`,
      coveredComment: (label) => `Esta sección también responde a ${label} — los dos tracks están activos, así que basta una sección (una sección ${label} propia también cuenta).`,
      suggest: {
        "trivial-change": "Tamaño sugerido xs — un cambio trivial (una errata, un texto o una configuración, un arreglo de una línea): un cambio, un change.md, dos aprobaciones.",
        "small-change": "Tamaño sugerido xs — un pequeño cambio de comportamiento (un mensaje de error más claro, un valor por defecto o un límite, una entrada vacía o ausente tratada): un cambio, un change.md con 1–3 criterios y tareas, dos aprobaciones.",
        "single-unit": "Tamaño sugerido s — una unidad de trabajo (un endpoint, pantalla, botón, campo…) con como mucho un track con secciones de diseño: una historia, las secciones core de los tracks, el plan aprobado en una sola llamada.",
        "several-tracks": "Tamaño sugerido l — tres o más tracks con secciones de diseño: la cadena completa.",
        "public-api": "Tamaño sugerido l — una API pública (consumidores externos, un contrato que mantener): la cadena completa.",
        "cross-system": "Tamaño sugerido l — cruza sistemas (+dist con otro track, o varios servicios): la cadena completa.",
        default: "Tamaño sugerido m — una función con su cadena completa (las secciones repetidas de los tracks fusionadas).",
      },
      optionalMark: "opcional en este tamaño",
      coveredMark: "cubierta por otro track",
      suggestTail: "Confírmalo o elige otro en la Fase 0 — spec_create {size} (CLI: create --size xs|s|m|l); sin tamaño: el scaffold completo.",
    },
    kindKept: (kept, asked) => `Esta función ya es del tipo '${kept}' — se mantiene (pediste '${asked}'). Crea otra para un tipo distinto.`,
    langKept: (kept, asked) => `Esta función ya está en '${kept}' — se mantiene (pediste '${asked}'). Una función, un idioma.`,
    // spec_create sobre una carpeta que ya existe (volver a ejecutarlo) lo dice; una función nueva cuyo slug también tiene una archivada se señala.
    createExisted: (slug) => `'${slug}' ya existe — no se recreó nada (se conservaron sus ficheros; volver a ejecutarlo solo añade los tracks que le faltan).`,
    createSummaryKept: "El resumen indicado no se escribió: los ficheros de la función ya tienen uno.",
    createArchivedTwin: (slug) => `También hay una función archivada llamada '${slug}' (.specs/_archive/${slug}) — para restaurarla más adelante, renombra primero una de las dos.`,
    // spec_create {kind: "bugfix"}: prerrelleno (reproduction · rootCause · condition · behaviour — nombres en inglés).
    bugPrefill: {
      bugOnly: (key) => `${key} es un dato de bugfix — pasa kind: "bugfix" (rellena bug.md y el criterio de regresión).`,
      bugOnlyCli: (flag) => `${flag} es un dato de bugfix — créala como bugfix: ${DEV_SPEC} bugfix "<nombre>" ${flag} "…" (o --kind bugfix); rellena bug.md y el criterio de regresión.`,
      oneLine: (key, max) => `${key} debe ser una sola línea de como máximo ${max} caracteres (va al criterio EARS).`,
      skipped: (list) => `No se rellenó — ${list}: el fichero ya existía o vino de una plantilla del proyecto (solo crea); escribe esos textos en él.`,
    },
    err: {
      noUsableName: (name) => `El nombre de función '${name}' no tiene caracteres utilizables (a-z, 0-9) para un nombre de carpeta.`,
      reserved: (slug) => `'${slug}' es un nombre reservado — elige otro nombre para la función.`,
      reservedWin: (slug) => `'${slug}' es un nombre reservado en Windows — elige otro nombre para la función.`,
      notFound: (slug, root) => `Función '${slug}' no encontrada en ${root}`,
      archivedHint: (slug) => `— está archivada (.specs/_archive/${slug}): restáurala primero (${DEV_SPEC} feature restore ${slug}).`,
      invalidJson: (rel, detail) => `${rel} no es JSON válido (${detail}) — corrígelo a mano; no se sobrescribirá.`,
      tasksMissing: (slug) => `tasks.md no encontrado para '${slug}'`,
      requirementsMissing: (slug) => `requirements.md no encontrado para '${slug}'`,
      taskNotFound: (n, file = "tasks.md") => `Tarea ${n} no encontrada en ${file}`,
      tasksNotText: (file = "tasks.md") => `${file} no está guardado en UTF-8 (sus letras acentuadas están en otra codificación — la página de códigos ANSI de Windows, la que escriben Set-Content / Add-Content de Windows PowerShell 5.1): no se ha cambiado nada, para que esas letras queden intactas. Guarda ${file} en UTF-8 (VS Code: "Reopen with Encoding" → Windows 1252, luego "Save with Encoding" → UTF-8) y vuelve a intentarlo.`,
      featureBusy: (slug, rel) => `Otro proceso de dev-spec está actualizando '${slug}' en este momento (${rel || `.specs/${slug}/.lock`}) — no se ha cambiado nada; vuelve a intentarlo en un momento. Si no hay otro editor ni comando de dev-spec en marcha, borra ese fichero.`,
      roadmapBusy: "Otro proceso de dev-spec está actualizando .specs/roadmap.json en este momento (.specs/.roadmap.lock) — no se ha cambiado nada; vuelve a intentarlo en un momento. Si no hay otro editor ni comando de dev-spec en marcha, borra ese fichero.",
      folderInUse: (rel) => `La carpeta ${rel} está en uso por otro programa (un editor, un indexador o antivirus, una terminal abierta dentro) — no se ha movido ni borrado nada; ciérralo y vuelve a intentarlo.`,
      lockStuck: (rel) => `Un bloqueo de dev-spec abandonado (${rel}) no se ha podido eliminar — el fichero (o una carpeta con ese nombre) está abierto en otro programa, es de solo lectura o no es un fichero. No se ha cambiado nada. Borra ${rel} a mano (revisa sus permisos) y vuelve a intentarlo.`,
      noText: "No se ha proporcionado texto.",
      unknownPhase: (phase, known) => `Fase desconocida '${phase}'. Conocidas: ${known}`,
      alreadyArchived: (slug) => `'${slug}' ya está archivada (.specs/_archive/${slug}) — renombra primero esta función (${DEV_SPEC} feature rename ${slug} "<nuevo nombre>") y luego archívala.`,
      renameNeedsName: "para renombrar hace falta un nombre nuevo.",
      sameSlug: "El nombre nuevo da el mismo slug.",
      alreadyExists: (slug) => `'${slug}' ya existe.`,
      renameArchived: (slug) => `'${slug}' es el nombre de una función archivada (.specs/_archive/${slug}) — elige otro nombre (con el mismo nombre, ninguna de las dos podría archivarse ni restaurarse).`,
      slugTaken: (slug, held, name) => `'${name}' llega a la carpeta .specs/${slug}/, que contiene otra función ('${held}') — el nombre de la carpeta conserva solo los primeros 64 caracteres del nombre. No se cambió nada: usa un nombre más corto que se diferencie dentro de ellos (para trabajar en '${held}', usa el nombre '${slug}').`,
      badTrack: "el track debe ser: tdd | saas | ai | sec | privacy | dist | api | ui | obs | data | port",
      cycle: (chain) => `Dependencia circular: ${chain}`,
      nameRequired: "el nombre es obligatorio",
      noSpecs: (root) => `No hay .specs/ en ${root}`,
      notGenerated: (file) => `${file} existe y no lo generó dev-spec — no se ha modificado.`,
      specsLinked: (rel) => `Se rechazó escribir en ${rel}: esa carpeta es un enlace (simbólico o junction) o apunta fuera de .specs/ — sustitúyela por una carpeta normal y vuelve a intentarlo. No se escribió nada.`,
      specsLinkedFile: (rel) => `Se rechazó escribir ${rel}: ese fichero es un enlace (simbólico) o apunta fuera de .specs/ — sustitúyelo por un fichero normal y vuelve a intentarlo. No se escribió.`,
      featureLinked: (rel) => `${rel} es un enlace (simbólico o junction) o apunta fuera de .specs/ — dev-spec nunca lee ni escribe una funcionalidad a través de un enlace: sustitúyelo por una carpeta normal.`,
      specsNotFolder: (rel) => `${rel} es un fichero donde dev-spec necesita una carpeta — renómbralo o muévelo y vuelve a intentarlo. No se escribió nada allí.`,
      specsNotFile: (rel) => `${rel} es una carpeta donde dev-spec escribe un fichero — renómbrala o muévela y vuelve a intentarlo. No se escribió.`,
      roadmapNotWritten: (file, broken) => `${broken} ${file} no se regeneró — generado a partir de lo que roadmap.json aún da, perdería las dependencias, el backlog y los hitos que no puede leer. Corrige .specs/roadmap.json y vuelve a ejecutar ${DEV_SPEC} roadmap --write.`,
      roadmapViewPartial: (broken) => `${broken} Esta vista deja fuera lo que no puede leer (las dependencias, el backlog y los hitos) hasta que se corrija.`,
      unknownSteering: (file, known) => `Fichero de steering desconocido '${file}'. Conocidos: ${known}`,
    },
    ears: {
      needsClar: "Marcador [NEEDS CLARIFICATION] sin resolver — resuélvelo antes del diseño.",
      noModal: "El criterio no tiene verbo modal (SHALL / DEVE / DEBE) — no es una frase EARS válida.",
      noId: "El criterio no tiene ID estable (p. ej., US-1.AC-1).",
      bareAcId: (id) => `'${id}' no es un ID estable que trace_check lea — escribe US-<historia>.AC-<n> (p. ej., US-1.${id}).`,
      subAcId: (id) => `'${id}' es un ID de subcriterio, no uno que trace_check lea — da a cada criterio su propio US-<historia>.AC-<n> (un solo nivel: US-1.AC-1, US-1.AC-2 …).`,
      paddedAcId: (id, canon) => `'${id}' tiene ceros a la izquierda — trace_check, tasks.md y el plan de pruebas comparan los IDs de AC tal como se escriben: escribe ${canon} (aquí y donde se cite).`,
      vague: (term) => `Término vago '${term}' — sustitúyelo por un valor concreto y comprobable.`,
      noKeyword: "Sin palabra clave EARS (WHEN/WHILE/IF/WHERE · QUANDO/ENQUANTO/SE/ONDE · CUANDO/MIENTRAS/SI/DONDE). Aceptable en requisitos ubicuos; confirma que es intencionado.",
    },
    classify: {
      conf: { high: "alta", medium: "media", none: "ninguna" },
      core: "core: siempre activo (toda función en modo Spec).",
      on: (t, conf, list, neg) => `+${t}: ACTIVO${conf ? ` [confianza ${conf}]` : ""} — señales encontradas: ${list}.${neg ? ` (${neg} apareció negado.)` : ""}`,
      off: (t, neg) => `+${t}: inactivo — ${neg ? `${neg} apareció negado.` : "ninguna señal encontrada."}`,
      offWeak: (t, list, neg) => `+${t}: inactivo — solo señales débiles (${list}), insuficientes por sí solas.${neg ? ` (${neg} apareció negado.)` : ""}`,
      substantial: "Ninguna señal de track, pero la descripción es sustancial — considera si aplica +tdd (corrección/casos límite).",
      weakOnly: (list) => `Activo solo por señales débiles — compruébalo: ${list}.`,
      possible: (t, sig) => `Posible +${t} — señal débil '${sig}' (necesita corroboración; no se ha activado).`,
      genericOnly: (t, list) => `Posible +${t} — solo palabras comunes de aplicación (${list}): ninguna nombra ${({ api: "un contrato de API (una API pública, OpenAPI / GraphQL / gRPC, un cambio incompatible…)",
        ui: "una cuestión de interfaz propia (un design system, la accesibilidad, un componente de UI, un estado vacío o de carga…)", obs: "una cuestión de operabilidad (un SLO, alertas, guardias, un runbook, un despliegue gradual…)",
        data: "una cuestión de pipeline de datos (un data warehouse, un job ETL / ELT, comprobaciones de calidad de datos, un backfill, linaje…)" })[t] ||
        "un segundo sistema (un broker, otro servicio, un webhook…)"}; no se ha activado.`,
      keptOff: (t, kw) => `+${t} se mantiene inactivo — '${kw}' apareció negado.`,
      onAlthough: (t, quoted, list) => `+${t} está ACTIVO aunque ${quoted} apareció negado — activado por: ${list}. Confirma que es intencionado.`,
      // los ajustes de señales del proyecto (.specs/classifier.json) y classify --explain
      overridesApplied: (list) => `Los ajustes de señales de este proyecto cambiaron la lectura (.specs/classifier.json): ${list.map((o) => `'${o.word}' para +${o.track} → ${({ off: "ninguna señal", weak: "una señal débil", strong: "una señal fuerte" })[o.effect]}`).join(", ")} — ${DEV_SPEC} signals list los muestra todos.`,
      overridesInvalid: (code, n) => `.specs/classifier.json ${code === "invalid-entries" ? `tiene ${n} entrada(s) no válida(s) (ignorada(s))` : `se ha ignorado (${({ "invalid-json": "no es JSON válido", "invalid-shape": "sin lista \"signals\"", "too-big": "demasiado grande", "not-a-file": "no es un fichero normal", unreadable: "ilegible" })[code] || code})`} — ${DEV_SPEC} signals list dice qué corregir.`,
      explainHead: "Palabras clave encontradas (track · palabra clave · nivel de la tabla → nivel final):",
      explainNone: "Ninguna palabra clave encontrada.",
      explainMatch: (m) => `  +${m.track} '${m.keyword}'${m.text.toLowerCase() !== m.keyword.toLowerCase() ? ` ("${m.text}")` : ""} · ${m.base || "—"} → ${({ shadowed: "absorbida (dentro de una expresión fuerte más larga)", none: "ninguna señal (una pista de contexto)", unbacked: "contexto, sin otra señal que lo respalde" })[m.tier] || m.tier}${m.cue ? " (una pista de contexto)" : ""}${m.override ? " (un ajuste del proyecto)" : ""}${m.negated ? ` · negada (${({ before: "una negación antes", after: "una expresión después", list: "una lista negada" })[m.negation] || m.negation})` : ""}`,
      explainOverridesHead: (n, min) => `Ajustes de señales del proyecto (.specs/classifier.json — ${n}; uno aprendido se aplica tras ${min} correcciones coherentes):`,
      explainOverride: (o, min) => `  +${o.track} '${o.word}' → ${o.effect} · ${o.origin === "set" ? "fijado a mano" : `aprendido, ${o.count} corrección(es)`}${o.active ? "" : ` · pendiente (${o.count} de ${min})`}${o.applied ? " · aplicado aquí" : ""}`,
      explainNoOverrides: "Ajustes de señales del proyecto: ninguno (.specs/classifier.json).",
    },
    // spec_tracks {action: "signals"} / dev-spec signals, y lo que spec_create aprende de una corrección de la Fase 0
    signals: {
      learnedPending: (t, w, e, n, min) => `Corrección de la Fase 0 registrada: '${w}' ${e === "off" ? `sugirió +${t} y lo dejaste inactivo` : `era solo una pista para +${t} y lo añadiste`} (${n} de ${min} — tras ${min} correcciones coherentes ${e === "off" ? `deja de sugerir +${t}` : `pasa a ser ${({ weak: "una señal débil", strong: "una señal fuerte" })[e]} de +${t}`} en este proyecto; ${DEV_SPEC} signals list).`,
      learnedActive: (t, w, e, n) => `Aprendido de ${n} correcciones coherentes de la Fase 0: '${w}' ${e === "off" ? `deja de sugerir +${t}` : `es ${({ weak: "una señal débil", strong: "una señal fuerte" })[e]} de +${t}`} en este proyecto (.specs/classifier.json — para deshacerlo: ${DEV_SPEC} signals forget ${t} "${w}").`,
      learnedDropped: (t, w, e) => `Esta elección de la Fase 0 contradice el ajuste '${w}' → ${e} para +${t}: eliminado (.specs/classifier.json).`,
      learnFailed: (code) => `La corrección de la Fase 0 no se ha registrado — ${code === "busy" ? ".specs/ está ocupado (otro proceso tiene el bloqueo)" : `.specs/classifier.json no se puede reescribir (${code}); ${DEV_SPEC} signals list dice qué corregir`}.`,
      capped: (max) => `.specs/classifier.json está lleno (${max} ajustes, todos vigentes) — olvida uno (${DEV_SPEC} signals forget <track> <palabra>) para registrar más.`,
      badOp: (op) => `Operación de señales desconocida '${op}' — una de: list, set, forget.`,
      needTrackWord: (op) => `signals ${op} necesita un track y una palabra — ${DEV_SPEC} signals ${op} <track> <palabra>${op === "set" ? " off|weak|strong" : ""} (spec_tracks {action: "signals", op: "${op}", track, word${op === "set" ? ", effect" : ""}}).`,
      coreTrack: "core siempre está activo — no tiene señales que ajustar.",
      badTrack: (t, list) => `No hay un track '${t}' en este proyecto — uno de: ${list}.`,
      badWord: (w) => `'${w}' no es una palabra de señal — letras y dígitos, con espacios, guiones, apóstrofos o puntos en medio, 2–60 caracteres (una palabra literal, nunca un patrón).`,
      badEffect: (e) => `Efecto desconocido '${e}' — uno de: off (ninguna señal), weak (un ancla: necesita una segunda señal), strong (activa el track por sí solo).`,
      notFound: (t, w) => `No hay un ajuste '${w}' para +${t} en .specs/classifier.json — ${DEV_SPEC} signals list los muestra.`,
      setDone: (t, w, e, prev) => `Fijado: '${w}' → ${e} para +${t} (${({ off: "ninguna señal", weak: "una señal débil", strong: "una señal fuerte" })[e]}; se aplica desde ahora en este proyecto)${prev ? ` — era ${prev}` : ""}.`,
      forgotten: (t, w, e) => `Olvidado: '${w}' → ${e} para +${t} — vuelven a aplicarse las señales de serie.`,
      listHead: (rel, n, active, min) => `${rel} — ${n} ajuste(s) de señales, ${active} vigente(s) (uno aprendido se aplica tras ${min} correcciones coherentes de la Fase 0):`,
      listNone: (rel) => `Ningún ajuste de señales (${rel}) — spec_create los aprende de las correcciones de la Fase 0; ${DEV_SPEC} signals set <track> <palabra> off|weak|strong fija uno.`,
      listItem: (o, min) => `  +${o.track} '${o.word}' → ${o.effect} · ${o.origin === "set" ? "fijado a mano" : `aprendido, ${o.count} corrección(es)`} · ${o.active ? "vigente" : `pendiente (${o.count} de ${min})`}${o.unknownTrack ? " · ese track ya no existe en este proyecto (sin uso)" : ""}${o.lastAt ? ` · ${o.lastAt.slice(0, 10)}` : ""}`,
      fileWarning: (rel, code, n) => `${rel} ${code === "invalid-entries" ? `tiene ${n} entrada(s) no válida(s) — se ignoran, y el fichero no se reescribe hasta que las corrijas o elimines a mano` : `se ignora y nunca se reescribe — ${({ "invalid-json": "no es JSON válido", "invalid-shape": "no tiene una lista \"signals\"", "too-big": "es demasiado grande (64 KB como máximo)", "not-a-file": "no es un fichero normal", unreadable: "no se puede leer" })[code] || code}; corrígelo a mano o bórralo`}.`,
      problem: (i, code) => `  entrada ${i + 1}: ${({ "invalid-entry": "no válida (track, word, effect off|weak|strong, count ≥ 1, origin learned|set)", duplicate: "repite una entrada anterior", "too-many": "más allá del límite de 200 ajustes" })[code] || code}`,
    },
    sectionStatus: { missing: "falta", unfilled: "sin rellenar", template: "solo la orientación de la plantilla", "na-short": "n/a sin una razón (4+ palabras)" },
    sectionNames: {
      "Performance Budget": "Presupuesto de Rendimiento", "Scale Design": "Diseño de Escala", "Multi-tenancy": "Modelo Multiinquilino",
      "Observability": "Observabilidad", "Cost Envelope": "Presupuesto de Coste", "Model Strategy": "Estrategia de Modelo",
      "Prompt Architecture": "Arquitectura de Prompt", "Token Economics": "Economía de Tokens", "Latency Budget": "Presupuesto de Latencia",
      "Eval Strategy": "Estrategia de Evaluación", "Safety & Abuse": "Seguridad y Abuso", "Fallback & Degradation": "Fallback y Degradación",
      "Observability for AI": "Observabilidad de IA", "Model Lifecycle": "Ciclo de Vida del Modelo", "Multi-modality": "Multimodalidad",
    },
    precommit: {
      header: "dev-spec-driven pre-commit:",
      earsErrors: (f, n) => `✗ ${f}: ${n} error(es) EARS`,
      earsClean: (f, n) => `✓ ${f}: EARS limpio (${n} criterios)`,
      earsWarnings: (f, n, w, p) => `⚠ ${f}: sin errores EARS (${n} criterios), pero ${[w ? `${w} aviso(s)` : null, p ? `${p} placeholder(s) de la plantilla sin rellenar` : null].filter(Boolean).join(" y ")} — no bloquea`,
      phantom: (f, n, list) => `✗ ${f}: ${n} referencia(s) AC/prueba fantasma — probablemente erratas: ${list}`,
      uncovered: (f, n, list) => `⚠ ${f}: ${n} AC(s) sin tarea (aviso): ${list}`,
      unidentified: (f, n, list) => `⚠ ${f}: ${n} criterio(s) sin ID US-<historia>.AC-<n> — la trazabilidad no cuenta ninguno (aviso): ${list}`,
      traceClean: (f, n) => `✓ ${f}: trazabilidad limpia (${n} ACs)`,
      blocked: (n) => `\nCommit bloqueado: ${n} problema(s) bloqueante(s) en los ficheros de spec preparados. Corrígelos o usa 'git commit --no-verify' para omitirlos.`,
    },
    doctor: {
      steeringMissing: (list) => `falta: ${list}`,
      steeringOk: "steering esencial presente (incl. constitución)",
      guardFloor: (rows, cmds) => `El registro de este repositorio (.git/.specs/roadmap.json) guarda el ajuste de guardia más estricto que ha visto, así que un .specs/roadmap.json restaurado o editado no lo baja: ${rows}. Para bajar uno aquí, ejecútalo tú mismo: ${cmds}`,
      guardFloorRow: (setting, held, tracked) => `${setting} ${held} (roadmap.json: ${tracked})`,
      guardRecordBroken: (cmd) => `El registro de los guardias de este repositorio (.git/.specs/roadmap.json) no se puede leer — el guardia de aprobaciones lo lee como ask, como mínimo. Reescríbelo fijando tú mismo el nivel: ${cmd}`,
      revokedRestored: (phase, at, revokedAt) => `${phase}: .state.json tiene una aprobación de ${at}, anterior a la revocación de ${revokedAt} que registró este repositorio — se lee como revocada (¿se restauró un .state.json antiguo?). Apruébala de nuevo si sigue siendo válida.`,
      specsLinks: (list, more) => `enlaces en .specs/ a través de los cuales dev-spec nunca lee ni escribe — se leen como ausentes: ${list}${more ? ` y ${more} más` : ""}. Sustituye cada uno por una carpeta o un fichero normal (copia allí su contenido).`,
      requirementsMissing: "falta requirements.md",
      clarificationsOpen: (n) => `${n} [NEEDS CLARIFICATION] sin resolver — resuelve antes del diseño`,
      clarificationsOpenPlan: (n) => `${n} [NEEDS CLARIFICATION] sin resolver en change.md — resuelve antes de aprobar el plan`,
      clarificationsOpenBug: (n) => `${n} [NEEDS CLARIFICATION] sin resolver en bug.md — resuélvelos antes de aprobar su Reproducción / Causa Raíz`,
      clarificationsOpenDesign: (n) => `${n} [NEEDS CLARIFICATION] sin resolver en design.md — resuélvelos antes de aprobar el diseño`,
      clarificationsNone: "ninguno sin resolver",
      scPresent: "presente",
      scMissing: "sin criterios de éxito medibles SC-###",
      prioritiesOk: "historias de usuario priorizadas",
      prioritiesMissing: "sin prioridad P1 (MVP) en una historia de usuario",
      acDup: (list) => `IDs de AC duplicados: ${list}`,
      acUnique: "IDs de AC únicos",
      earsDetail: (n, e, w) => `criterios=${n}, errores=${e}, avisos=${w}`,
      earsNoCriteria: (ids, file = "requirements.md") => `${file} cita IDs de AC (${ids}) que ningún criterio validado por EARS contiene — escribe cada AC como elemento de lista, título o línea que empiece por su ID ('- US-1.AC-1 — CUANDO …', '- [US-1.AC-1] …'), o como fila de tabla bajo un título de Criterios de Aceptación`,
      earsNoAcIds: (list, file = "requirements.md") => `${file} tiene criterios (${list}) sin ningún ID de AC que trace_check lea — numera cada uno US-<historia>.AC-<n> (US-1.AC-1, US-1.AC-2 …); un AC-1 suelto no lo es`,
      designMissing: "falta design.md",
      mermaidOk: "tiene un diagrama",
      mermaidMissing: "no se encontró diagrama mermaid",
      mermaidTemplate: "el diagrama mermaid sigue siendo el de la plantilla (Componente → Base de Datos) — dibuja la arquitectura de esta función",
      constitutionOk: "presente — verifica que cada principio se comprueba",
      constitutionMissing: "sin sección Verificación de la Constitución en el diseño",
      saasAllFilled: "las 5 rellenadas",
      aiAllFilled: "las 10 rellenadas",
      gatesPending: (list) => `esperando aprobación humana: ${list} — ejecuta /approve antes de avanzar`,
      gatesOk: "todas las fases presentes aprobadas",
      unverified: (list) => `marcadas sin evidencia de verificación: ${list}`,
      verifiedOk: "toda tarea marcada con comando _Verify:_ tiene evidencia",
      rootCauseMissing: "bug.md → Causa Raíz sin rellenar — ninguna corrección antes de conocer la causa",
      rootCauseOk: "causa raíz documentada",
      reproMissing: "bug.md → Reproducción sin rellenar",
      reproOk: "reproducción documentada",
    },
    next: {
      fixChecks: (ids, slug) => `Corrige las verificaciones bloqueantes (${ids}) — ejecuta /spec-doctor ${slug} para ver los detalles.`,
      reReview: (files) => `Nueva revisión: ${files} modificado(s) tras la última aprobación — vuelve a aprobar la fase afectada.`,
      approvedMissing: (files, slug, phase) => `${files} se aprobó pero ya no existe — restáuralo (se borró después de su aprobación) o, si no va a volver, retira esa aprobación: /approve ${slug} ${phase} --revoke.`,
      stateInvalid: (error, slug) => `${error} Mientras no se repare no se puede aprobar, marcar ni cerrar nada, y las aprobaciones, marcas y evidencias que guarda no se pueden leer — corrígelo a mano o restáuralo desde git (¿marcadores de conflicto de un merge? resuélvelos; ${DEV_SPEC} merge-state --install lo fusiona por su significado a partir de entonces) y luego /spec-doctor ${slug}.`,
      roadmapInvalid: (error, slug) => `${error} Mientras no se repare no se puede aprobar, revocar ni cerrar nada — los roles de aprobación y las comprobaciones del proyecto que guarda no se pueden leer. Corrígelo a mano o restáuralo desde git (¿marcadores de conflicto de un merge? resuélvelos; ${DEV_SPEC} merge-state --install lo fusiona por su significado a partir de entonces) y luego /spec-doctor ${slug}.`,
      approveRequirements: (slug) => `Revisa y aprueba los requisitos — /approve ${slug} requirements.`,
      approveDesign: (slug) => `Revisa y aprueba el diseño — /approve ${slug} design.`,
      approveTasks: (slug) => `Revisa y aprueba el desglose de tareas — /approve ${slug} tasks.`,
      approveTestPlan: (slug) => `Revisa y aprueba el plan de pruebas — /approve ${slug} test-plan.`,
      approveEvalPlan: (slug) => `Revisa y aprueba el plan de evals — /approve ${slug} eval-plan.`,
      approveBugDesign: (slug) => `Revisa y aprueba bug.md (Reproducción + Causa Raíz — el diseño de un bugfix) — /approve ${slug} design.`,
      signOffTests: (slug, what) => `Aprobación de la Fase 4: la implementación ya empezó, así que las pruebas ya no se escriben primero — ${({ tdd: "comprueba que cada prueba planificada existe con su T-ID en el nombre de la prueba (test(\"T-01 …\")) para que tests-in-code la encuentre", ai: `comprueba que el conjunto de evals es el de la propia función y registra la línea base (/eval ${slug} baseline)`, both: `comprueba que cada prueba planificada existe con su T-ID en el nombre de la prueba (test("T-01 …")) y que el conjunto de evals es el de la propia función, y registra la línea base (/eval ${slug} baseline)` })[what]}. Después apruébalo — /approve ${slug} tests.`,
      approveTests: (slug, what) => `Fase 4, el gate estricto: ${({ tdd: "escribe todas las pruebas planificadas y confirma que cada una falla por la razón correcta", ai: "escribe las pruebas deterministas y el harness de evals, y registra la línea base", both: "escribe todas las pruebas planificadas (cada una fallando por la razón correcta) y el harness de evals, y registra la línea base" })[what]} — /spec ${slug} tests; ningún código de implementación antes. Después apruébalo — /approve ${slug} tests.`,
      implement: (n, text, slug) => `Implementa la tarea #${n}: ${text} — /executeTask ${slug}.`,
      allDone: (slug) => `Todas las tareas hechas — cierra la función con /spec-finish ${slug} (spec_finish): informe de preparación + resumen del merge. Opcional, antes: /spec-review ${slug} simplify — una limpieza del código de la propia funcionalidad sin cambiar el comportamiento, probada por sus pruebas.`,
      reviewBranch: (slug, list) => `Panel de revisión (meta.reviewModels: ${list}): primero la revisión de la rama en cada modelo — /spec-review ${slug} branch, un revisor nuevo por modelo (en la ejecución con subagentes: la revisión final) — salvo que el ledger ya tenga su línea "Final review: ×N" desde la última tarea (una tarea hecha sin subagentes no escribe línea en el ledger — si hiciste una después de la revisión, vuelve a ejecutar la revisión); después la pasada de simplificación opcional, las comprobaciones del proyecto y /spec-finish ${slug}.`,
      breakIntoTasks: (slug) => `Desglosa el diseño en tareas — /spec ${slug} tasks.`,
      drifted: (slug, day, n, total, files) => `'${slug}' se cerró el ${day}, pero ${n} de ${total} fichero(s) de implementación cambiaron desde entonces: ${files} (${DEV_SPEC} drift ${slug}). La línea base solo dice que cambiaron: /spec-review ${slug} converge lee el código criterio a criterio, a partir de esos ficheros. Después decide: la spec ahora es incorrecta → /spec-change ${slug} impact (o una función nueva con _Supersedes:_); el código es incorrecto → corrígelo (/spec-bugfix); inofensivo → vuelve a ejecutar /spec-finish ${slug} para una línea base nueva.`,
      finished: (slug, day, total, signOff) => `'${slug}' está cerrada (${day}) — sus ${total} fichero(s) de implementación no han cambiado desde entonces.` +
        (!signOff ? ` Nada más que hacer aquí — /spec-report drift ${slug} la comprueba tras cambios futuros.`
          : signOff.why ? ` La aprobación final (execution, ${signOff.at}) es anterior a ${signOff.why} — vuelve a confirmarla: /approve ${slug} execution${signOff.role ? " --role " + signOff.role : ""}.`
            : ` Falta la aprobación final${signOff.missing ? ` — ${signOff.missing}${signOff.signed ? ` (ya validaron: ${signOff.signed})` : ""}` : ""}: /approve ${slug} execution${signOff.role ? " --role " + signOff.role : ""}.`),
      verifySuite: (slug, list) => `'${slug}' está cerrada, pero sus verificaciones del proyecto no tienen una ejecución correcta desde la última actividad en las tareas: ${list} — el gate de fin de turno devuelve un "hecho" hasta que pasen, y /spec-finish también se niega, salvo que la aprobación forzada de execution, dada por el usuario, ya exima la ejecución fallida (spec_finish la lista en \`waived\`; volver a ejecutarla le pregunta de nuevo al usuario). Si no, ejecútalas y registra las ejecuciones: ${DEV_SPEC} finish ${slug} --run (o spec_finish {evidence: [{name, command, exitCode}]}).`,
      verifyDuplicate: (slug, list, n) => `Todas las tareas están marcadas, pero no todas están verificadas: ${list} — hay dos tareas con el número ${n}, así que una ejecución registrada para la #${n} solo llega a la primera (${DEV_SPEC} done ${slug} ${n} responde por ella). Renumera las tareas en .specs/${slug}/tasks.md para que cada número sea único (un cambio del plan: /spec ${slug} tasks; doctor: duplicate-tasks), vuelve a aprobar la fase tasks (/approve ${slug} tasks) y registra después la ejecución de cada tarea renumerada.`,
      signOffWhy: { approvals: (list) => `la aprobación de ${list}`, changeRequests: (list) => `la solicitud de cambio ${list}`, join: " y " },
      refinish: (slug, day, why) => `'${slug}' se cerró el ${day}, pero cambió desde entonces (${why}) y todas sus tareas están hechas — ciérrala de nuevo: /spec-finish ${slug} (spec_finish {write: true}) renueva el informe de preparación, el resumen del merge y la línea base de drift; después vuelve a dar la aprobación final: /approve ${slug} execution.`,
      driftedStale: (why) => `También cambió desde ese cierre (${why}): decidas lo que decidas, vuelve a cerrarla después — /spec-finish (spec_finish {write: true}) registra la línea base nueva.`,
      verify: (slug, list, n, runnable) => `Todas las tareas están marcadas, pero no todas están verificadas: ${list} — /spec-finish y la aprobación final se niegan hasta que cada una tenga una ejecución correcta. ` +
        (runnable ? `Vuelve a ejecutar el comando _Verify:_ de la tarea ${n} y registra el resultado: ${DEV_SPEC} done ${slug} ${n} --run` : `El _Verify:_ de la tarea ${n} no indica ningún comando que ejecutar: escribe primero su comando (un cambio del plan: /spec ${slug} tasks), o registra la ejecución que hiciste, con su propio código de salida — spec_complete_task {name: "${slug}", number: ${n}, evidence: {command, exitCode}} (${recordRunLine(slug, n)})`) +
        "; una ejecución que falla significa que primero hay que corregir el código.",
    },
    clarify: {
      resolveMarker: (mk) => "Resuelve [NEEDS CLARIFICATION]: " + (mk || "(sin especificar)"),
      addSuccessCriteria: "Añade una sección Criterios de Éxito con resultados medibles y agnósticos a la tecnología (SC-001 …).",
      idSuccessCriteria: "Da a cada criterio de éxito un ID estable (SC-001 …) y un objetivo medible.",
      prioritize: "Prioriza las historias de usuario (P1 = la porción MVP que entrega valor sola; P2/P3 incrementales).",
      independentTest: "Indica cómo cada historia de usuario puede testearse de forma independiente (para ser lanzable por sí sola).",
      quantifyVague: (line, text) => `Cuantifica el término vago en la línea ${line}: ${text}`,
      edgeCases: "Lista los casos límite y el comportamiento de manejo de errores (cada uno como un AC SI…ENTONCES).",
      outOfScope: "Indica explícitamente qué está FUERA de alcance.",
      nfr: "Especifica los requisitos no funcionales (rendimiento / seguridad / accesibilidad) con objetivos medibles.",
      unwanted: "Añade criterios de comportamiento no deseado (SI…ENTONCES / IF…THEN / SE…ENTÃO) para las rutas de fallo.",
      tenant: "Especifica el aislamiento de inquilino: el inquilino A nunca debe leer/escribir datos del inquilino B (escríbelo como un AC).",
      rateLimit: "Especifica los límites de tasa (por usuario / por inquilino / global).",
      aiQuality: "Especifica el objetivo de calidad de salida y el comportamiento de rechazo para la ruta de IA.",
      aiCost: "Especifica un techo de coste por solicitud ($/tokens).",
      changeSummary: "Escribe el Resumen del cambio en change.md: qué cambia y por qué, en una línea.",
      changeCriteria: "Escribe 1–3 criterios de aceptación EARS en change.md (1. **US-1.AC-1** — CUANDO … EL SISTEMA DEBE …).",
      changeApproach: "Escribe el Enfoque en change.md: qué toca el cambio, y por qué eso es todo.",
      changeScope: (detail) => `Mantenlo como cambio, o conviértelo en una función: ${detail}.`,
    },
    hook: {
      earsClean: (n) => `Verificación EARS: ${n} criterios, todo limpio ✓`,
      earsIssues: (errs, warns, top, hasErr, file = "requirements.md") =>
        `Verificación EARS en ${file} — ${errs} error(es), ${warns} aviso(s):\n${top}` +
        (hasErr ? (file === "change.md" ? "\nCorrige los errores antes de aprobar el plan." : "\nCorrige los errores antes de avanzar al diseño.") : ""),
      traceOk: (n) => `Trazabilidad: los ${n} ACs cubiertos por tareas ✓`,
      traceGaps: (feature, parts) => `Lagunas de trazabilidad en ${feature}:\n  - ${parts}`,
      roadmapUpdated: (pct, complete, total) => `Roadmap actualizado → ${pct}% (${complete}/${total} funciones).`,
      sessionHeader: "dev-spec-driven — funciones en .specs/:",
      sessionLine: (name, tracks, phase, done, total) => `  • ${name} [${tracks}] — ${phase} (${done}/${total} tareas)`,
      sessionMore: (n) => `  … +${n} función(es) más — /spec-status (o ${DEV_SPEC} list) las muestra todas`,
    },

    evidenceGate: {
      noContent: "La evidencia necesita un comando (con su exit code) o un resumen — un exit code solo no prueba nada.",
      manualOnRunnable: (n, slug) => `Tarea ${n}: se registró una nota, pero su comando _Verify:_ no se ejecutó — sigue sin verificar hasta que se registre una ejecución correcta: ${DEV_SPEC} done ${slug} ${n} --run`,
      redPhaseTestWord: "la prueba",
      redPhaseVerify: (n, slug, test) => `La tarea ${n} escribe una prueba que debe FALLAR (la fase roja), así que un _Verify:_ que debe pasar nunca pasará en ella. Marca la tarea ${n} con _Expect: fail_ — una ejecución que FALLE es entonces su prueba (${test} falla antes del arreglo) y una que pase se rechaza: ${DEV_SPEC} done ${slug} ${n} --run. O mueve el comando a la tarea que la pone en verde (el arreglo — su _Verify:_ prueba entonces el arreglo).`,
      failedRun: (n, code, slug, runnable) => `Tarea ${n}: su última ejecución registrada falló (exit ${code}) — una nota no cambia eso; sigue sin verificar hasta que se registre una ejecución correcta ` +
        (runnable ? `de su comando _Verify:_: ${DEV_SPEC} done ${slug} ${n} --run` : "(un comando con exit code 0)."),
      duplicateNumber: (n) => `Tarea ${n}: otra tarea también usa el número ${n} y la evidencia registrada es de esa — esta sigue sin verificar; renumera las tareas y luego registra la evidencia de esta.`,
      staleEvidence: (n, slug, runnable) => `Tarea ${n}: la evidencia registrada es de otra tarea o de un comando _Verify:_ anterior — sigue sin verificar hasta que se registre ` +
        (runnable ? `una ejecución de esta: ${DEV_SPEC} done ${slug} ${n} --run` : "la evidencia de esta."),
      reason: { "no-evidence": "sin evidencia", "failed-run": "la última ejecución falló", "manual-note-on-runnable-verify": "solo una nota, comando _Verify:_ sin ejecutar", "duplicate-number": "número compartido con otra tarea",
        "stale-evidence": "evidencia de otra tarea o de otro comando _Verify:_",
        "unexpected-pass": "la ejecución pasó, pero _Expect: fail_ necesita una ejecución en rojo",
        unobserved: "ejecución no observada por el harness",
        "command-mismatch": "la ejecución registrada no es su comando _Verify:_" },
      commandMismatch: (n, slug, ran, verify, red) => `Tarea ${n}: la ejecución registrada (\`${ran}\`) no es una ejecución de su comando _Verify:_ (${verify}) — queda marcada, pero sigue sin verificar hasta que se registre una ejecución ${red ? "QUE FALLE " : ""}de ese comando (tal como está escrito — con varios comandos _Verify:_, todos ellos en UNA sola ejecución unidos con \` && \`; un \`cd <raíz del proyecto> &&\`, \`set -o pipefail;\` o VAR=valor tuyo delante vale (un cd a otra carpeta es otra ejecución), pero nunca quites uno que tenga el _Verify:_)` +
        (red ? ` — regístrala ANTES de que entre la corrección, mientras la prueba aún falla: ${DEV_SPEC} done ${slug} ${n} --run (una ejecución roja de otro comando nunca cuenta; con la corrección ya hecha, apártala — git stash push -- <los ficheros de la corrección>, no un git stash a secas: se llevaría también tasks.md y .state.json — para esa ejecución y luego restáurala).` : `: ${DEV_SPEC} done ${slug} ${n} --run`),
      duplicateTasks: (list) => `números de tarea repetidos: ${list} — complete/brief eligen la copia de una tarea activa (la primera pendiente, si no, la primera), la de un track desactivado solo cuando ninguna tarea activa tiene el número; renuméralas`,
      evidenceMoved: (list, slug) => `ejecuciones registradas bajo un número de tarea pertenecen a una tarea que ahora tiene otro número (renumerada): ${list} — la evidencia se guarda por número, así que ninguna de las dos tareas lee esa ejecución; registra la ejecución de la tarea movida: ${DEV_SPEC} done ${slug} <n> --run`,
    },
    observed: {
      on: "Modo de evidencia OBSERVADO — una tarea cuyo _Verify:_ tiene un comando solo queda verificada con una ejecución correcta que el harness vio (en Claude Code, el hook de observación del plugin guarda cada ejecución Bash de un comando _Verify:_ o de una verificación del proyecto) o que dev-spec done --run / finish --run hizo; la ejecución de una verificación del proyecto también (roadmap.json meta.evidence). Un cliente solo MCP no tiene ese hook: sus ejecuciones se registran con " + DEV_SPEC + " done <función> <n> --run. Solo con la herramienta PowerShell (Windows sin Git Bash), una ejecución queda registrada únicamente cuando Claude Code da su código de salida — las demás se registran también con --run.",
      unguarded: "La evidencia observada solo es tan fuerte como la guardia de aprobaciones, y está desactivada (meta.approvalGuard): un agente que añada una línea a un .execution/observed.jsonl falsifica una ejecución observada. Actívala — " + DEV_SPEC + " init --approval-guard ask (o deny) — para que escribir ese registro se pregunte o se rechace.",
      off: "Modo de evidencia REPORTADO — las ejecuciones que un agente reporta verifican tal como se dan (roadmap.json meta.evidence); cada registro sigue diciendo si el harness la observó.",
      badValue: (v) => `--evidence admite reported u observed (recibido '${v}').`,
      badInput: (v) => `evidence debe ser "reported" u "observed" (recibido '${v}').`,
      unobservedRedNote: (n, slug) => `La tarea ${n} está marcada _Expect: fail_: su prueba es la ejecución en ROJO, y el harness nunca la vio — este proyecto solo verifica ejecuciones observadas (roadmap.json meta.evidence: observed). Repite la ejecución en rojo donde se observe: aparta la corrección (git stash), ejecuta el comando _Verify:_ con la herramienta Bash en Claude Code o con ${DEV_SPEC} done ${slug} ${n} --run (debe fallar), después restaura la corrección y registra su ejecución correcta.`,
      unobservedNote: (n, slug) => `Tarea ${n}: la ejecución quedó registrada, pero el harness nunca la vio — este proyecto solo verifica un comando _Verify:_ con una ejecución observada (roadmap.json meta.evidence: observed). Ejecuta el comando con la herramienta Bash en Claude Code y vuelve a registrarlo, o deja que la CLI lo ejecute: ${DEV_SPEC} done ${slug} ${n} --run`,
      neverObserved: "Nunca se observó ninguna ejecución en este proyecto: solo Claude Code con el plugin dev-spec-driven las guarda (hooks/observe-hook.js) — un cliente solo MCP no tiene hook, así que registra las ejecuciones con " + DEV_SPEC + " done <función> <n> --run (o vuelve atrás: " + DEV_SPEC + " init --evidence reported).",
      naHint: "Este proyecto solo verifica ejecuciones que el harness vio (roadmap.json meta.evidence: observed): ejecuta el comando con la herramienta Bash en Claude Code, o por la CLI (--run).",
    },
    taskDone: {
      done: (n, verified, done, total) => `Tarea ${n} hecha${verified ? " (verificada)" : ""}. ${done}/${total}`,
      already: (n, verified, done, total) => `La tarea ${n} ya estaba hecha${verified ? " (verificada)" : ""}. ${done}/${total}`,
      next: (n, text) => `  siguiente → #${n} ${text}`,
      allDone: "  — todo hecho ✓",
      noRunnable: (n) => `la tarea ${n} no tiene un marcador _Verify: <comando>_ ejecutable`,
      shellHint: "Consejo: la shell predeterminada de Windows (cmd.exe) no pudo ejecutar esta línea de comandos tal como está escrita. Si el comando _Verify:_ está escrito para una shell POSIX, reinténtalo con --shell bash (o define DEV_SPEC_SHELL=bash).",
      posixOnWindows: (cmd, kinds) => `el comando _Verify:_ \`${cmd}\` usa sintaxis de shell POSIX (${kinds.map((k) => ({ "single-quotes": "comillas simples '…'", variable: "$VARIABLES" })[k] || k).join(", ")}) que cmd.exe — la shell predeterminada de --run en Windows — interpreta de otra forma, a menudo sin fallar: no tiene comillas simples y nunca expande $VAR, así que una comprobación rota podría registrarse como ejecución correcta. No se ejecutó nada; la tarea sigue abierta. Vuelve a ejecutarlo con --shell bash (Git Bash; o define DEV_SPEC_SHELL=bash), con --shell pwsh si es un comando de PowerShell (o pasa el script a PowerShell entre comillas dobles: pwsh -NoProfile -Command "…") — o con --shell cmd para ejecutarlo igualmente en cmd.exe.`,
      pwshInPosix: (cmd, kinds, shell) => `el comando _Verify:_ \`${cmd}\` pasa a PowerShell un script con ${kinds.map((k) => ({ variable: "$VARIABLES", backtick: "acentos graves (backticks)" })[k] || k).join(" y ")} fuera de comillas simples, pero lo ejecuta una shell POSIX (${shell}), que los expande antes — \`exit $LASTEXITCODE\` queda en un \`exit\` sin código (sale con 0), así que una comprobación que falla podría registrarse como correcta. No se ejecutó nada; la tarea sigue abierta. En una shell POSIX pon el script entre comillas simples (pwsh -NoProfile -Command '…; exit $LASTEXITCODE'), o ejecútalo con --shell pwsh (o define DEV_SPEC_SHELL=pwsh) y escribe solo el PowerShell (_Verify: Invoke-Pester -Path tests -CI_).`,
    },

    tracks: {
      unknown: (items, valid) => `Track${items.length > 1 ? "s" : ""} desconocido${items.length > 1 ? "s" : ""}: ${items.map((u) => `'${u.token}'` + (u.suggestion ? ` (¿querías decir '${u.suggestion}'?)` : "")).join(", ")}. Tracks válidos: ${valid}.`,
      cannotRemoveCore: "'core' está siempre activo — no se puede quitar.",
      bugfixNeedsTdd: "Un bugfix es siempre test-first — no se puede quitar +tdd.",
      portBugfix: "+port no puede ir en un bugfix: un bugfix cambia el comportamiento a propósito, un port lo mantiene igual — porta en una funcionalidad propia (/spec) y corrige el bug antes o después.",
      notActive: (list) => `No activo: ${list} — nada que quitar.`,
      removed: (list, slug) => `Tracks desactivados: ${list}. No se borró ningún fichero — los artefactos inactivos se quedan donde están y vuelven a contar si vuelves a añadir el track. Vuelve a ejecutar /spec-doctor ${slug}.`,
      restoredSections: (list) => `El track eliminado cubría estas secciones de los tracks que quedan — vuelven a design.md, por rellenar: ${list}.`,
      addedOnCreate: (slug, list) => `'${slug}' ya existía — tracks añadidos: ${list} (artefactos, secciones de diseño, steering, tareas) — no se sobrescribió nada.`,
      designTitle: (name) => `# Diseño: ${name}`,
      acPlaceholder: (tr) => `[el criterio +${tr} que prueba esta tarea]`,
      designSections: (marker) => `design.md (secciones ${marker})`,
      addedDesign: "design.md (+secciones)",
      addedTasks: "tasks.md (+tareas)",
      addedActiveTracks: "classification.md (Tracks Activos)",
      taskBlock: (track, start) => BUILD.es.trackTasks({ track, start }),
    },

    args: {
      missing: (list) => `Falta(n) argumento(s) obligatorio(s): ${list}`,
      invalid: (list) => `Argumento(s) no válido(s): ${list}`,
      item: (arg, expected, got) => `${arg} debe ser ${expected} (recibido: ${got})`,
      type: { string: "una cadena", integer: "un entero", number: "un número", boolean: "un booleano (true/false)", array: "un array", object: "un objeto", null: "null" },
      arrayOf: (t) => `un array (cada elemento ${t})`,
      oneOf: (list) => `uno de: ${list}`,
      atLeast: (n) => `≥ ${n}`,
      atMost: (n) => `≤ ${n}`,
      between: (lo, hi) => `entre ${lo} y ${hi}`,
      atLeastItems: (n) => `con al menos ${n} ${n === 1 ? "elemento" : "elementos"}`,
      unknownArgs: (tool, items, valid) => `Argumento${items.length > 1 ? "s" : ""} desconocido${items.length > 1 ? "s" : ""} para ${tool}: ${items.map((u) => u.argument + (u.didYouMean ? ` (¿quizás ${u.didYouMean}?)` : "")).join(", ")} — no se hizo nada. ${tool} acepta: ${valid}.`,
      inapplicable: (tool, mode, names, allowed) => `${tool} {${mode}} no admite ${names} — no se hizo nada. Con ${mode} admite: ${allowed || "ningún otro argumento"}.`,
      notObject: "arguments debe ser un objeto JSON.",
      dotdot: "projectDir no puede contener segmentos de ruta '..'.",
      network: (dir) => `projectDir debe ser una carpeta local — una ruta de red o de dispositivo (${dir}) se rechaza, para que una llamada a una herramienta nunca apunte este servidor local a otra máquina; abre el proyecto localmente (o inicia el servidor con él como carpeta de trabajo).`,
      projectMissing: (dir) => `projectDir ${dir}: esa carpeta no existe — revisa la ruta (solo spec_init crea la carpeta de un proyecto).`,
      projectNotDir: (dir) => `projectDir ${dir} es un fichero, no una carpeta.`,
      projectNoSpecs: (dir) => `projectDir ${dir} no contiene un proyecto dev-spec (una .specs/ con roadmap.json, steering/ o una feature) — spec_import solo lee ficheros en el proyecto por defecto o en uno que spec_init haya preparado: ejecuta primero spec_init con este projectDir.`,
      projectUnknown: (dir, why) => (why === "host"
        ? `Sin carpeta de proyecto en la que trabajar: el cliente MCP inició este servidor sin indicar ninguna (la variable del proyecto llegó sin expandir — Claude Desktop deja el \${CLAUDE_PROJECT_DIR} del plugin tal como está escrito), en su propia carpeta, ${dir}, donde no encuentra ningún proyecto que usar.`
        : `Sin carpeta de proyecto en la que trabajar: sin projectDir, este servidor usaría ${dir}, la raíz de un disco, la carpeta personal o la carpeta del sistema — nunca la de un proyecto.`) +
        " Pregunta al usuario en qué carpeta está el proyecto y pásala como projectDir — una ruta absoluta (una relativa no tiene carpeta desde la que partir) — en cada llamada; spec_init {projectDir} prepara uno nuevo." +
        (why === "host" ? "" : " O define SPEC_PROJECT_DIR en la configuración del servidor.") + " No se hizo nada.",
      projectUri: (uri) => `projectDir ${uri} no es un URI file:// local de una carpeta (file:///C:/ruta en Windows, file:///ruta en los demás sistemas).`,
      unknownTool: (name) => `Herramienta desconocida: ${name} — tools/list lista las herramientas de este servidor.`,
      noTool: "tools/call necesita params.name — la herramienta a llamar (tools/list las lista).",
      toolFailed: (why) => `La herramienta falló: ${why}`,
      tooLarge: (n, max) => `Solicitud no válida: un mensaje de ${n}+ caracteres supera el límite de este servidor, ${max} (DEV_SPEC_MCP_MAX_MESSAGE) — se descartó.`,
    },
    jsonShape: {
      invalid: (rel, detail) => `${rel} tiene una estructura inesperada (${detail}) — corrígelo a mano; no se sobrescribirá.`,
      topLevel: "el nivel superior debe ser un objeto",
      features: "'features' debe ser un objeto",
      featureEntry: (k) => `features.${k} debe ser un objeto`,
      dependsOn: (k) => `features.${k}.dependsOn debe ser un array de nombres de funciones`,
      meta: "'meta' debe ser un objeto",
      backlog: "'backlog' debe ser un array",
      backlogEntry: "cada entrada de 'backlog' debe ser un objeto con 'name'",
      approvals: "'approvals' debe ser un objeto",
      evidence: "'evidence' debe ser un objeto",
      tracks: "'tracks' debe ser un array",
      approvalHistory: "'approvalHistory' debe ser un array",
      changes: "'changes' debe ser un array",
      finishChecks: "'finishChecks' debe ser un objeto",
      signoffs: "'signoffs' debe ser un objeto",
      unticks: "'unticks' debe ser un array",
      protectedTests: "'protectedTests' debe ser un objeto (su 'files' un objeto, su 'lifts' un array)",
    },
    depend: {
      // "Necesita atención" de ROADMAP.md / .html: un dependsOn que no nombra ninguna función
      roadmapStale: (feature, list, args) => `depende de ${list}, que no es ninguna función (una entrada antigua o editada a mano en .specs/roadmap.json) — vuelve a definir la lista sin ella: ${DEV_SPEC} depend ${feature} ${args}`,
      unknown: (list) => `Cada dependencia debe ser una función existente — no encontrada(s): ${list}`,
    },
    evals: {
      usage: "Uso: node run-evals.js <función> [--dry-run] [--set-baseline] [--require-live] [--without-prompt] [--model=ID] [--project=DIR] [--max-items=N]",
      noEvalsDir: (slug, dir) => `No hay carpeta evals/ para '${slug}' en ${dir}`,
      noPromptToDrop: "harness de evals: --without-prompt compara con y sin tus instrucciones, y esta funcionalidad no tiene ninguna en prompts/. No se ejecutó nada.",
      requireLive: "harness de evals: ANTHROPIC_API_KEY no está definida y se pidió --require-live — no se hará un dry run en su lugar.",
      unknownFlag: (flag, suggestion) => `harness de evals: opción desconocida ${flag}` + (suggestion ? ` — ¿quizás ${suggestion}?` : "") + " No se ejecutó nada.",
      extraArg: (word) => `harness de evals: argumento inesperado '${word}' — una función por ejecución. No se ejecutó nada.`,
      header: (slug) => `dev-spec-driven evals — función '${slug}'`,
      config: (model, prompt, mode) => `  modelo: ${model}   prompt: ${prompt}   modo: ${mode}`,
      none: "(ninguno)",
      modeDry: "DRY-RUN (sin llamadas al modelo)",
      modeLive: "REAL",
      noKey: "  (ANTHROPIC_API_KEY no definida — ejecución en seco. Defínela para una ejecución real.)",
      badJson: (set, err) => `  ✗ ${set}.json — JSON no válido: ${err}`,
      badItems: (set) => `  ✗ ${set}.json — 'items' debe ser un array`,
      emptySet: (set) => `  ✗ ${set}.json — sin elementos que evaluar: un conjunto que no evalúa nada no puede aprobar — añade elementos de eval (evals/README.md) o borra el fichero`,
      badItem: (set, label, why) => `  ✗ ${set}.json — elemento ${label}: ${why}`,
      moreBad: (n) => `      … +${n} elemento(s) no válido(s)`,
      itemWhy: {
        notObject: "no es un objeto",
        noId: "sin 'id' (texto no vacío)",
        noInput: "sin 'input' (texto no vacío)",
        noExpect: "sin objeto 'expect'",
        unknownType: (t, types) => `tipo de evaluador desconocido '${t}' (usa ${types})`,
        noValue: (t) => `'${t}' necesita un 'value'`,
        badRegex: (msg) => `la regex no compila: ${msg}`,
        noRubric: "'judge' necesita una 'rubric'",
      },
      badThresholds: (why) => `  ✗ thresholds.json — ${why}`,
      thresholdsShape: "debe ser un objeto que dé a cada conjunto (golden / adversarial / regression) un número entre 0 y 1",
      capped: (set, max, total) => `  ⚠ ${set}: limitado a ${max}/${total} elementos (auméntalo con --max-items=N)`,
      wouldRun: (set, n, kinds) => `  • ${set}: ${n} elemento(s) — ejecutaría ${kinds}`,
      score: (ok, set, pass, n, pct, thr) => `  ${ok ? "✓" : "✗"} ${set}: ${pass}/${n} = ${pct}% (umbral ${thr}%)`,
      idle: (n, pass, ids) => (n ? `      ${n} de los ${pass} que pasan también pasan sin ninguna instrucción, así que no prueban nada de ellas: ${ids}. Hazlos más exigentes, o guárdalos solo para comparar modelos.` : "      todos los que pasan necesitan tus instrucciones ✓"),
      failure: (id, detail) => `      - ${id}: ${detail}`,
      error: (msg) => `ERROR ${msg}`,
      resp: (sample) => ` | respuesta: ${sample}`,
      fail: "falló",
      judge: "juez",
      judgeSkipped: "juez no usado (heurística aplicada)",
      unknownGrader: (t) => `evaluador desconocido '${t}'`,
      vsBaseline: "\n  vs baseline:",
      delta: (set, base, cur, sign, pp) => `    ${set}: ${base}% → ${cur}% (${sign}${pp}pp)`,
      baselineWritten: (rel) => `\n  baseline guardada → ${rel}`,
      tokens: (i, o) => `\n  tokens: ${i} de entrada / ${o} de salida`,
      dryInvalid: "\nEl dry run encontró conjunto(s) de evals no válido(s) — corrígelos antes de una ejecución real.",
      liveInvalid: "\nConjunto(s) de evals no válido(s) — corrígelos primero; no se ha llamado a ningún modelo.",
      dryOk: "\nDry run completado — los conjuntos son válidos. Define ANTHROPIC_API_KEY y vuelve a ejecutar para obtener resultados reales.",
      verdict: (below) => `\nVeredicto: ${below ? "POR DEBAJO DEL UMBRAL ✗" : "todos los conjuntos pasan ✓"}`,
      crashed: (msg) => `error en el harness de evals: ${msg}`,
    },

    traceGapText: {
      kinds: {
        uncoveredByTasks: "ACs sin tarea",
        phantomAcsInTasks: "tareas referencian ACs desconocidos (¿erratas?)",
        uncoveredByTests: "ACs sin prueba planeada",
        phantomAcsInTests: "el plan de pruebas cubre ACs desconocidos (¿erratas?)",
        phantomTestsInTasks: "tareas referencian pruebas desconocidas (¿erratas?)",
        testsNotMappedToTasks: "pruebas planeadas que ninguna tarea pone en verde",
        missingImplFiles: "ficheros _Implements:_ que no existen",
        unidentifiedCriteria: "criterios sin ID US-<historia>.AC-<n> (la trazabilidad no cuenta ninguno)",
      },
      gap: (label, list) => `${label}: ${list}`,
      allCovered: (n) => `los ${n} ACs cubiertos por tareas`,
      removedKinds: {
        phantomAcsInTasks: "las tareas aún citan ACs que una solicitud de cambio eliminó (elimina o actualiza esas tareas — no es una errata)",
        phantomAcsInTests: "el plan de pruebas aún cubre ACs que una solicitud de cambio eliminó (elimina o actualiza esas filas — no es una errata)",
      },
      removedRef: (id, n) => `${id} (solicitud de cambio #${n})`,
    },
    phaseNames: {
      complete: "completada", executing: "en ejecución", "tasks-ready": "tareas listas", "eval-plan": "plan de evals", "test-plan": "plan de pruebas",
      design: "diseño", requirements: "requisitos", classified: "clasificada", empty: "vacía",
    },
    featureOps: {
      removeNeedsConfirm: (slug, n) => `Eliminar '${slug}' borra .specs/${slug}/ definitivamente (${n} fichero(s)). No se ha borrado nada — pasa confirm: true para eliminarla, o archívala (reversible).`,
      removeNeedsConfirmLink: (slug) => `.specs/${slug}/ es un enlace (simbólico o junction): eliminar '${slug}' borra solo el enlace — la carpeta a la que apunta y sus ficheros se conservan. No se ha borrado nada — pasa confirm: true para eliminar el enlace.`,
      removeChangedSincePreview: (slug) => `No se borró nada: .specs/${slug}/ cambió después de preguntar al usuario por su eliminación (otra función renombrada con este nombre, o ficheros editados mientras la pregunta esperaba) — su confirmación cubría la carpeta que se le mostró. Pregúntale de nuevo.`,
      backlogNotFound: (name, known) => `'${name}' no está en el backlog${known ? ` (backlog: ${known})` : " (el backlog está vacío)"}.`,
      backlogIsFeature: (name, slug) => `'${name}' ya tiene una spec (.specs/${slug}/) — el backlog es para funciones aún sin spec (estado: ${DEV_SPEC} status ${slug}).`,
      backlogAppended: (name) => `'${name}' ya está en el backlog — la nueva nota se añadió a su nota (para sustituirla: quita el elemento y vuelve a añadirlo).`,
      fromBacklog: (name, note) => `Del backlog (${name}): ${note}`,
      backlogKept: (name) => `'${name}' ya está en el backlog con esa nota — nada cambió.`,
      backlogNoteFull: (name, max) => `'${name}' ya está en el backlog y su nota pasaría de ${max} caracteres — la nueva nota no se añadió: regístrala con otro nombre.`,
      backlogNoteLong: (name, max) => `La nota de '${name}' pasa de ${max} caracteres — no se añadió nada al backlog: acorta la nota.`,
    },
    cliOutput: {
      words: { pass: "ok", warn: "aviso", fail: "falla", "gaps-found": "con lagunas", clear: "clara", "needs-clarification": "requiere aclaración", error: "error" },
      yes: "sí", no: "no",
      tracks: (label, conf) => `Tracks: ${label}   confianza: ${conf}`,
      note: (n) => `\nNota: ${n}`,
      langHint: (l) => `Idioma: texto en portugués de Brasil (--lang ${l} en create / init).`,
      created: (dir, lang, files, kept) => `Creado en ${dir} [${lang}]:\n  ${files}` + (kept ? `\n  (ya existían, se mantienen: ${kept})` : ""),
      nothingNew: "(nada nuevo)",
      steeringCreated: (f) => `Creado ${f}`,
      steeringExists: (f) => `Ya existe (no se ha modificado) ${f}`,
      steeringSeeded: (comps, tokens) => `  rellenado a partir del código: ${comps} ${comps === 1 ? "componente" : "componentes"} · ${tokens} ${tokens === 1 ? "token" : "tokens"} — falta revisar las filas y añadir las variantes y las notas de cada componente`,
      feature: (slug, label, lang) => `Función '${slug}' [${label}] (${lang})`,
      noFeatures: (dir) => `No hay funciones en ${dir}`,
      startHint: (init) => `  Para empezar una: ${DEV_SPEC} classify "<idea>", luego ${init ? `${DEV_SPEC} init, luego ` : ""}${DEV_SPEC} create <nombre> --size xs|s|m|l (en Claude Code: /spec <idea>).`,
      listLine: (name, tracks, phase, done, total) => `  ${name.padEnd(28)} [${tracks}]  ${phase}  (${done}/${total} tareas)`,
      statusHead: (f, tracks, phase) => `Función: ${f}  [${tracks}]  fase: ${phase}`,
      statusTasks: (done, total, next) => `Tareas: ${done}/${total}` + (next ? `  siguiente → ${next}` : ""),
      doctorHead: (f, tracks, verdict, ready) => `Diagnóstico: ${f}  [${tracks}]  veredicto=${verdict}  lista para avanzar: ${ready}`,
      doctorNextGate: (phase, ready, ids, unreadable) => ready ? `  siguiente gate ${phase}: las verificaciones pasan` : ids ? `  siguiente gate ${phase}: falla (${ids})` : unreadable ? `  siguiente gate ${phase}: su fichero no se puede leer — conviértelo en un fichero legible` : `  siguiente gate ${phase}: aún nada que aprobar`,
      traceHead: (f, verdict, acs, covered) => `Trazabilidad: ${f}  veredicto=${verdict}  ACs=${acs}  cubiertos por tareas=${covered}`,
      earsHead: (n, m, verdict) => `EARS: ${n} criterios, ${m} con verbo modal, veredicto=${verdict}`,
      next: (n, text, left, total) => `Siguiente → #${n} ${text}  (quedan ${left}/${total})`,
      allDone: "Todas las tareas hechas ✓",
      batch: (list) => `  lote paralelo: ${list}`,
      mergeSummaryAt: (p) => `\nResumen del merge → ${p}`,
      briefAt: (p, inline) => `Brief → ${p}` + (inline ? "  (solo inline: tarea de prompt +ai)" : ""),
      reportAt: (p) => `  informe → ${p}`,
      ledgerAt: (p) => `  ledger → ${p}`,
      unresolved: (list) => `  ⚠ sin resolver: ${list}`,
      approved: (phase, f) => `Fase '${phase}' de ${f} aprobada ✓`,
      backlogHead: (n) => `Backlog (${n}):`,
      backlogAdded: (name) => `✓ '${name}' añadida al backlog`,
      backlogRemoved: (name) => `✓ '${name}' eliminada del backlog`,
      wrote: (file, pct, c, t) => `✎ generado ${file}` + (pct != null ? `  (${pct}%, ${c}/${t})` : ""),
      noRoadmapFeatures: (dir) => `Aún no hay funciones en ${dir}`,
      roadmapHead: (pct, c, t, cycle) => `Hoja de ruta — progreso global ${pct}%  (${c}/${t} completas)` + (cycle ? `  ⚠ CICLO: ${cycle}` : ""),
      deps: (list, unmet) => `  deps: ${list}` + (unmet ? ` (pendientes: ${unmet})` : ""),
      scanHead: (root, truncated) => `Análisis de ${root}` + (truncated ? " (truncado en el límite)" : ""),
      scanFiles: (n, stack) => `  ficheros: ${n}  | stack: ${stack || "desconocido"}`,
      scanDirs: (list) => `  carpetas de primer nivel: ${list}`,
      scanExt: (list) => `  por extensión: ${list}`,
      scanEndpoints: (n, files) => `  endpoints: ${n} ruta(s) en ${files} fichero(s)`,
      coverage: (pct, d, t) => `Cobertura de specs: ${pct}%  (${d}/${t} ficheros de código nombrados en _Implements:_)`,
      undocumented: (list) => `  carpetas sin cobertura: ${list}`,
      // dupes (1.28): el informe de código duplicado — spec_scan {duplicates: true}
      dupesHead: (f, existing, within, n, files, lines) => `Duplicados — ${f}: ${existing} ${existing === 1 ? "lugar repite" : "lugares repiten"} código existente · ${within} ${within === 1 ? "repetido" : "repetidos"} dentro de la funcionalidad  (ventanas de ${n} líneas de código; ${files} ${files === 1 ? "fichero" : "ficheros"}, ${lines} ${lines === 1 ? "línea de código leída" : "líneas de código leídas"})`,
      dupesHeadProject: (total, n, files, lines) => `Duplicados — el proyecto: ${total} ${total === 1 ? "bloque repetido" : "bloques repetidos"}  (ventanas de ${n} líneas de código; ${files} ${files === 1 ? "fichero" : "ficheros"}, ${lines} ${lines === 1 ? "línea de código leída" : "líneas de código leídas"})`,
      dupesNoCode: "  aún no existe ningún fichero de código nombrado por los _Implements:_ de sus tareas — nada que comparar",
      dupesNone: "  no hay código repetido",
      dupesExisting: (at, n, also) => `  ⚠ ${at} (${n} líneas) repite ${also} — reutiliza o extiende el código existente`,
      dupesWithin: (at, n, also) => `  · ${at} (${n} líneas) también en ${also}`,
      dupesAlsoMore: (n) => `+${n}`,
      dupesMore: (n) => `  … y ${n} más (se listan los más largos)`,
      dupesTruncated: (n) => `  (solo se leyeron los primeros ${n} ficheros de código — el límite: una repetición más allá no se ve)`,
      dupesPartial: (unread, mb) => `  (se alcanzó el límite de bytes — ${mb} MB de código: ${unread === 1 ? "1 fichero de código más quedó" : `${unread} ficheros de código más quedaron`} sin leer, una repetición en ellos no se ve)`,
      // design-system (1.35): el registro contra el código, o una funcionalidad contra el registro — spec_scan {designSystem: true}
      dsHead: (file, comps, tokens) => `Design system — ${file}: ${comps} ${comps === 1 ? "componente" : "componentes"} · ${tokens} ${tokens === 1 ? "token" : "tokens"}`,
      dsHeadNone: (file) => `Design system — todavía sin registro (${file})`,
      dsCreate: `  créalo a partir del código: ${DEV_SPEC} steering design-system.md`,
      dsFound: (comps, tokens, files) => `  en el código: ${comps} ${comps === 1 ? "componente" : "componentes"} · ${tokens} ${tokens === 1 ? "token" : "tokens"} en ${files} ${files === 1 ? "fichero de tokens" : "ficheros de tokens"}`,
      // 1.38: los breakpoints — los anchos que captura la revisión visual (el `breakpoints` de spec_scan {designSystem: true})
      bpHead: (widths, how) => `  breakpoints: ${widths} px — los anchos que captura la revisión visual (${how})`,
      bpFrom: {
        "ui.md": (at) => `la línea Breakpoints de ${at}`,
        code: (at) => `declarados en ${at}`,
        partial: (at) => `declarados en ${at}, y luego el conjunto por defecto de la revisión donde quede sitio — los demás anchos del proyecto, los de su framework o los de una media query simple, no se leen — para elegir, enuméralos todos en la línea Breakpoints de .specs/steering/ui.md`,
        default: () => "ninguno declarado — el conjunto por defecto de la revisión: enumera los tuyos en la línea Breakpoints de .specs/steering/ui.md",
      },
      bpUnread: (n, list) => `  ⚠ ${n} ${n === 1 ? "breakpoint cuyo ancho no se leyó" : "breakpoints cuyo ancho no se leyó"} — ${list}: escribe los anchos del proyecto (320–3840 px) en la línea Breakpoints de .specs/steering/ui.md`,
      bpLimit: {
        "breakpoint-widths": (read, count, first) => `  (${count} ${count === 1 ? "ancho no capturado" : "anchos no capturados"}, el primero ${first} px — la revisión captura ${read})`,
        "breakpoint-line": (read, count, first, at) => `  (${at}: solo se leen los primeros ${read} caracteres de la línea Breakpoints)`,
      },
      dsMissingHead: (n) => `  en el código, fuera del registro (${n}) — una fila por cada uno:`,
      dsStaleHead: (n) => `  en el registro, pero su ruta no indica ningún fichero (${n}):`,
      // 1.39: los ficheros que aún importan un componente `_Deprecated:_` (el `deprecatedUses` del informe del proyecto — un informe)
      dsDepUsesHead: (n, total, atLeast) => `  componentes obsoletos que el código aún importa (${atLeast ? "al menos " : ""}${n} ${total === 1 ? "de la fila" : `de las ${total} filas`} _Deprecated:_ con un fichero en el código) — migra cada uno:`,
      dsDepUsesRow: (name, use, n, list, at) => `    ${name}${use ? " → " + use : ""} — ${n} ${n === 1 ? "fichero" : "ficheros"}: ${list}${at ? `  (${at} ficheros dan ese nombre)` : ""}`,
      dsDepUsesNone: (name, use, read) => `    ${name}${use ? " → " + use : ""} — ninguna importación suya ${read === 1 ? "en el fichero leído" : `en los ${read} ficheros leídos`}: no prueba que no se use (lo que no se lee está abajo)`,
      dsDepUsesUnbound: (n, name, at) => `      ${n} ${n === 1 ? "fichero .mdx / .vue muestra" : "ficheros .mdx / .vue muestran"} <${name}> sin importación — una importación automática, un registro global o un provider de MDX, sin resolver; el primero: ${at}`,
      dsDepUsesUnlocated: (list) => `  (ningún fichero de componente que lee el análisis da ese nombre — un fichero .tsx / .jsx / .js / .vue / .svelte / .astro o el index de una carpeta de componentes; cuando varios index lo dan a ficheros distintos, el index que nombra la ruta de la fila —, así que no se buscó quién lo importa: ${list})`,
      dsSourcesNew: (list) => `  ficheros de tokens que el registro no indica (_Token sources:_): ${list}`,
      dsLibrariesNew: (list) => `  bibliotecas de UI en package.json que el registro no indica (_Libraries:_): ${list}`,
      dsDriftHead: (n) => `  valores de tokens que el código tiene distintos del registro (${n}) — la fila como la tiene el código:`,
      dsDriftWas: (v, src) => `(el registro: ${v}; el código: ${src})`,
      dsSourcesGone: (list) => `  ficheros de tokens que el registro indica y que ya no existen (_Token sources:_): ${list}`,
      dsUnitsUnread: (list) => `  filas de la tabla de unidades que no indican ninguna unidad CSS o ninguna propiedad (no leídas): ${list}`,
      dsUnitsPast: (n, read) => `  (solo se leen las primeras ${read} filas de la tabla de unidades: ${n} más no se ${n === 1 ? "lee" : "leen"})`,
      dsInSync: "  el registro enumera todos los componentes, tokens, ficheros de tokens y bibliotecas de UI que la lectura encontró (la comparación es por nombres, no por el valor de un token)",
      dsMore: (n) => `    … y ${n} más`,
      dsLimit: {
        files: (n) => `  (se alcanzó el límite de ficheros — ${n} recorridos: el resto no se leyó)`,
        "token-files": (n) => `  (solo se leen los primeros ${n} ficheros de tokens: el resto no se compara)`,
        "token-candidates": (n) => `  (solo se leen los primeros ${n} ficheros con nombre de fichero de tokens, por ruta: el resto no se compara)`,
        "file-size": (n, file) => `  (${file} es mayor que los ${n} caracteres que se leen de cada fichero: el resto de una hoja de estilos no se compara, un fichero JSON de ese tamaño no se lee)`,
        tokens: (n) => `  (solo se leen los primeros ${n} tokens del código: el resto no se compara)`,
        "registry-rows": (n) => `  (solo se comprueba en los primeros ${n} componentes del registro si su ruta ya no existe)`,
        "view-files": (n) => `  (solo se leen los primeros ${n} ficheros de vista de la funcionalidad en busca de valores fijos)`,
        // (1.37 revisión 2: at — el fichero:línea de la primera eliminación sin evaluar, count — cuántas, sheet — la hoja que detuvo la búsqueda;
        // revisión 3: chars — el límite de caracteres, alone — esa hoja sola lo supera)
        "focus-sheets": (n, at, count) => `  (${count} ${count === 1 ? "eliminación del contorno sin evaluar" : "eliminaciones del contorno sin evaluar"} — la primera: ${at}: los estilos de foco se buscaron en las primeras ${n} hojas de estilo del proyecto, un límite — las comprobaciones de interfaz del proyecto las evalúan: ${DEV_SPEC} design-system)`,
        "focus-chars": (n, at, count, sheet, chars, alone) => `  (${count} ${count === 1 ? "eliminación del contorno sin evaluar" : "eliminaciones del contorno sin evaluar"} — la primera: ${at}: los estilos de foco se buscaron en ${n} ${n === 1 ? "hoja de estilo" : "hojas de estilo"}, ${alone ? `hasta ${sheet}, que por sí sola supera` : `hasta que ${sheet} hubiera llevado el análisis más allá de`} los ${chars / 1024}K caracteres que analiza una búsqueda de foco — las comprobaciones de interfaz del proyecto las evalúan: ${DEV_SPEC} design-system)`,
        // (1.37 revisión 1: los demás límites de las comprobaciones de interfaz — count: cuántos cortó, file: el primero)
        "view-size": (n, file, count) => `  (${count} ${count === 1 ? "fichero de vista es mayor" : "ficheros de vista son mayores"} que los ${n} caracteres que se leen de cada fichero — el primero: ${file}: las comprobaciones de interfaz no leyeron el resto, y las del proyecto omiten una hoja de estilo tan larga)`,
        "line-length": (n, file, count) => `  (${count} ${count === 1 ? "línea tiene" : "líneas tienen"} más de ${n} caracteres — la primera en ${file}: cada una se lee hasta ahí, y una etiqueta que corta no se evalúa)`,
        "tag-length": (n, file, count) => `  (${count} ${count === 1 ? "etiqueta no se evalúa" : "etiquetas no se evalúan"} — la primera en ${file}: leída más allá de ${n} líneas o del límite de caracteres del lector)`,
        "file-findings": (n, file, count) => `  (${count} ${count === 1 ? "hallazgo de interfaz más" : "hallazgos de interfaz más"} allá de los ${n} de un fichero — el primero en ${file}: contados, no listados)`,
        // (1.38: las comprobaciones de interfaz del proyecto — n: los ficheros de vista leídos; at / count: las eliminaciones del contorno sin evaluar)
        "ui-files": (n, at, count) => `  (las comprobaciones de interfaz leyeron ${n === 1 ? "el primer fichero de vista" : `los primeros ${n} ficheros de vista`} del proyecto, un límite: el resto no se cuenta${count ? ` — ${count} ${count === 1 ? "eliminación del contorno sin evaluar" : "eliminaciones del contorno sin evaluar"}, la primera: ${at}` : ""})`,
        // (1.39: la búsqueda en los scripts del hecho — n: los scripts leídos; bound: files | chars, el límite que la terminó
        // (ninguno: se leyeron todos; un límite la termina tras 32 scripts por lo menos); count / file: los scripts leídos solo en
        // parte, el primero por ruta)
        "motion-scripts": (n, file, count, bound) => `  (se buscó una mención del movimiento reducido ${bound ? `en los primeros ${n} scripts del proyecto, la ruta más corta primero — un límite ${bound === "chars" ? "de sus caracteres" : "de su número"}` : `${n === 1 ? "en el script" : `en los ${n} scripts`} del proyecto`}${count ? ` — ${count} ${count === 1 ? "leído" : "leídos"} solo en parte, el primero: ${file}` : ""}: una mención más allá de lo leído no se ve)`,
        "component-files": (n) => `  (se leyeron ${n} ficheros de componentes en busca de los demás componentes que exportan, y se alcanzó un límite — los ficheros o caracteres leídos, o los nombres guardados de un fichero: el resto no se compara)`,
        "workspace-manifests": (n) => `  (se alcanzó un límite de los patrones de workspace — leídos ${n} de los ficheros package.json de los paquetes del workspace: las bibliotecas de los demás no se comparan)`,
        // (1.39: los límites propios de los usos obsoletos — `deprecatedUses.limits`, nunca los del informe)
        "usage-files": (n) => `  (los usos de los componentes obsoletos se buscaron en los primeros ${n} ficheros que lee el análisis — un límite de ficheros o de caracteres: el resto no se cuenta)`,
        "deprecated-follow": (n, chars, steps) => `  (las reexportaciones seguidas para los usos de los componentes obsoletos alcanzaron un límite — ${n} ficheros, ${chars / 1048576} MB o ${steps} pasos: una importación a través del resto no se cuenta)`,
        "font-values": (n, file) => `  (solo se leen las primeras ${n} pilas de fuentes de un fichero — el primer fichero que lo superó: ${file})`,
        "motion-values": (n, file) => `  (solo se leen los primeros ${n} valores de movimiento de un fichero — el primer fichero que lo superó: ${file})`,
      },
      dsFeatureHead: (f, reuse, extend, news) => `Design system — ${f}: Reutilizar: ${reuse} · Extender: ${extend} · Nuevo: ${news}`,
      dsFeatureNoRows: "  el diseño no tiene ninguna fila de componente ([UI] Uso del Design System)",
      dsRawHead: (n, files) => `  valores fijos en sus ficheros de vista (${n} en ${files} ${files === 1 ? "fichero" : "ficheros"}) — candidatos a un token:`,
      dsRawNear: (t) => `≈ ${t} (cercano, no el mismo color)`,
      dsRawGroupsHead: "  valores repetidos (los más frecuentes primero):",
      dsRawGroup: (v, n, files) => `    ${v} ×${n} en ${files} ${files === 1 ? "fichero" : "ficheros"}`,
      dsUnitsHead: (n) => `  unidades fuera de la tabla de unidades del registro (${n}) — la convención del equipo, un informe:`,
      dsUnitsLine: (unit, allowed) => `(${unit}; la tabla: ${allowed})`,
      dsRawNone: (files) => `  ningún valor fijo en ${files === 1 ? "su fichero de vista" : `sus ${files} ficheros de vista`}`,
      dsNoViewFiles: "  ningún fichero de vista o de estilo entre sus ficheros de _Implements:_ — nada que leer",
      dsRegistered: (list) => `  ✓ añadido al registro del design system: ${list}`,
      dsUnregistered: (list) => `  ▲ no añadido al registro del design system (no es un nombre simple de componente, o el fichero no se pudo escribir): ${list}`,
      // 1.37: las comprobaciones de interfaz de los ficheros de la funcionalidad (el `uiChecks` de spec_scan {designSystem: true, name})
      uiHead: (n) => `  Comprobaciones de interfaz (${n}) — spec_finish avisa de cada una, salvo las solo del informe:`,
      uiHeadPlain: (n) => `  Comprobaciones de interfaz (${n}):`,
      uiNone: (files) => `  Comprobaciones de interfaz: nada en ${files === 1 ? "su fichero de vista" : `sus ${files} ficheros de vista`}`,
      uiReportTag: "(solo en el informe)",
      uiLegend: "  qué significa cada una:",
      uiRule: {
        "zoom-disabled": "el viewport impide el zoom con los dedos (user-scalable=no, maximum-scale por debajo de 2) — dejar que la gente amplíe (WCAG 1.4.4)",
        "img-no-alt": "una <img> sin alt — decir lo que muestra, o alt=\"\" cuando es decoración (WCAG 1.1.1)",
        "outline-removed": "el contorno de foco se elimina y ningún estilo de foco del proyecto lo sustituye — mantener un indicador visible (:focus-visible con un contorno, un anillo o un borde; WCAG 2.4.7)",
        "click-no-keyboard": "un handler de clic en un elemento que el teclado no alcanza — usar un <button> o un <a href>, o hacerlo enfocable: un tabindex, con un role y un handler de tecla (WCAG 2.1.1)",
        "paste-blocked": "un handler de pegar cancela el pegado sin leer el portapapeles — nunca bloquear el pegado: gestores de contraseñas, códigos largos (WCAG 3.3.8 en un paso de inicio de sesión o de código; en otros, un defecto de usabilidad)",
        // 1.38
        "font-size-viewport": "texto dimensionado solo en unidades del viewport (font-size: 5vw, text-[5vw]) no crece al ampliar la página — darle un término en rem / em: clamp(1rem, 0.5rem + 2vw, 2.5rem) (WCAG 1.4.4, fallo F94)",
        "transition-all": "transition: all (o sin propiedad) anima todas las propiedades que cambian, también las de maquetación — enumerar las que deben moverse",
      },
      uiSilenced: (n) => `  (${n} ${n === 1 ? "silenciada" : "silenciadas"} por un comentario ui-check-off)`,
      // 1.38: las comprobaciones de interfaz de los ficheros de vista del proyecto (el `uiChecks` de spec_scan {designSystem: true}:
      // un inventario — recuentos y el primer lugar de cada regla, nunca una lista; tag: uiReportTag de una regla solo del informe, o "")
      uiProjectHead: (n, files) => `  Comprobaciones de interfaz en los ficheros de vista del proyecto (${n} en ${files === 1 ? "el fichero leído" : `los ${files} leídos`}) — el informe de cada funcionalidad lista las suyas; spec_finish avisa de las de una funcionalidad +ui:`,
      uiProjectRule: (id, n, files, at, tag) => `    ${id}  ${n} en ${files} ${files === 1 ? "fichero" : "ficheros"}${tag ? " " + tag : ""} — la primera: ${at}`,
      uiProjectNone: (files) => `  Comprobaciones de interfaz: nada en ${files === 1 ? "el fichero de vista" : `los ${files} ficheros de vista`} del proyecto`,
      // 1.42: las eliminaciones que un estilo de foco leído en otro sitio dispensó (`excused`) — un recuento y un recordatorio, nunca un hallazgo
      uiProjectExcused: (id, n, files, at) => `  ${id}: ${n} ${n === 1 ? "eliminación dispensada" : "eliminaciones dispensadas"} en ${files} ${files === 1 ? "fichero" : "ficheros"} — un estilo de foco en los ficheros leídos las dispensa todas; comprueba que los elementos que pierden el contorno reciben uno (la primera: ${at})`,
      // (los hechos del proyecto por código — at: el primer lugar, fichero:línea)
      uiFact: {
        "no-reduced-motion": (n, at) => `  ▲ el código declara movimiento — una animación, una transición de transform o un desplazamiento suave (${n} ${n === 1 ? "lugar" : "lugares"}, el primero: ${at}) — y ninguno de los ficheros de vista y scripts del proyecto leídos menciona el movimiento reducido: ofrecer una variante reducida — @media (prefers-reduced-motion: reduce), motion-reduce: / motion-safe: de Tailwind (WCAG 2.3.3, AAA)`,
      },
      // (el marcador `_UI checks off:_` del proyecto en design-system.md — list: `<regla> <cuántos ocultó> — <motivo>`, unidas por `; `;
      // e: una entrada no aplicada, como la nombra el informe; n: las entradas leídas)
      uiOff: (list) => `  (desactivadas en el proyecto — _UI checks off:_ en design-system.md: ${list})`,
      uiOffIgnored: {
        "no-reason": (e) => `  ▲ _UI checks off:_ nombra ${e} sin un motivo entre paréntesis — no se aplica: escribir \`${e} (por qué)\``,
        "unknown-rule": (e) => `  ▲ _UI checks off:_ nombra ${e}, que no es una comprobación de interfaz ni un hecho del proyecto — no se aplica`,
        unreadable: (e) => `  ▲ _UI checks off:_ contiene "${e}", que no sigue \`<id-de-regla> (motivo)\` — no se aplica`,
        "past-bound": (e, n) => `  ▲ _UI checks off:_ se lee hasta sus primeras ${n} entradas — "${e}" y las siguientes no se aplican`,
      },
      dsTokensNew: (n) => `  tokens en el código, fuera del registro (${n}) — una fila por cada uno:`,
      dsPending: (list) => `  en el código, construidos por una funcionalidad sin terminar (entran en el registro con su finish): ${list}`,
      clarify: (f, tracks, verdict, n) => `Aclarar: ${f}  [${tracks}]  → ${verdict} (${n} pregunta(s))`,
      naHead: (f, tracks, phase, verdict, gatesOk) => `Función: ${f}  [${tracks}]  fase: ${phase}  veredicto=${verdict}  gates aprobados: ${gatesOk}`,
      changed: (list) => `  ⚠ modificado desde la última aprobación: ${list}`,
      renamed: (a, b) => `'${a}' renombrada → '${b}' ✓`,
      archived: (f, dest) => `'${f}' archivada → .specs/${dest} ✓`,
      removed: (f) => `'${f}' eliminada ✓`,
      wouldRemove: (slug, dir, n, entries) => `Esto eliminaría '${slug}' definitivamente: ${dir} (${n} fichero(s): ${entries})`,
      confirmHint: (slug) => `No se ha eliminado nada. Vuelve a ejecutar con --yes para confirmar — o archívala: ${DEV_SPEC} feature archive ${slug}`,
      protectLift: (file, by, day, reason, ended, active) => ended ? `  levantamiento terminado: ${file} — por ${by}, ${day}` : `  ${active ? "levantada" : "levantada (terminada después)"}: ${file} — por ${by}, ${day}: "${reason}"`,
      protectAccept: (file, by, day, reason) => `  contenido aceptado: ${file} — por ${by}, ${day}: "${reason}"`,
      missingValue: (flag) => `falta el valor de --${flag}`,
      unknownFlag: (flag, suggestion) => `opción desconocida ${flag}` + (suggestion ? ` — ¿quizás ${suggestion}?` : ".") + " Las opciones están en `" + DEV_SPEC + " help`.",
      unknownRules: (tool, known) => `herramienta desconocida '${tool}'. Conocidas: ${known}`,
      bundleWrote: (file, n, kb) => `Escrito ${file} — el motor en un solo fichero (${n} módulos, ${kb} KB).`,
      bundleUse: (custom) => `Define DEV_SPEC_BUNDLE=1${custom ? ` y DEV_SPEC_BUNDLE_PATH=${custom}` : ""} en el entorno con que arranca Claude Code / tu cliente MCP para usarlo. Vuelve a generarlo tras cada actualización del plugin: un bundle desactualizado se ignora (se cargan los módulos).`,
      scaleSections: (list) => `Secciones de escala: ${list}`,
      aiSections: (list) => `Secciones de IA: ${list}`,
      dependsOn: (f, deps, order, unknown) => `${f} depende de: ${deps || "(ninguna)"}` + (order != null ? `  orden=${order}` : "") + (unknown ? `  ⚠ dependencias desconocidas: ${unknown}` : ""),
      trackNow: (f, tracks) => `'${f}' ahora [${tracks}]`,
      usage: (syntax) => `uso: ${syntax}`,
      unknownCommand: (c, near) => `comando desconocido '${c}'${near ? ` — ¿quizás '${near}'?` : "."} Ejecuta \`${DEV_SPEC} help\`.`,
      unknownClient: (c, known) => `cliente desconocido '${c}'. Conocidos: ${known}`,
      noJson: (c) => `--json no está disponible para '${c}': solo imprime texto. Ejecútalo sin --json.`,
      flagNotFor: (flag, c, list) => `${flag} no es una opción de '${c}'` + (list ? ` (sus opciones: ${list})` : " (no tiene ninguna)") + `. Ejecuta \`${DEV_SPEC} help\`.`,
      extraArgs: (c, extra) => `'${c}' recibió argumento(s) inesperado(s): ${extra}. Ejecuta \`${DEV_SPEC} help\` para ver la sintaxis.`,
      needsRun: (flag) => `${flag} solo se aplica con --run (cómo se ejecutan los comandos) — añade --run, o quita ${flag}.`,
      runOrEvidence: "--run registra la ejecución que hace; --evidence / --exit / --cmd informan de una ejecución hecha en otro lugar — pasa una cosa o la otra.",
      projectEmpty: "--project está vacío — indica la carpeta del proyecto, u omite --project (la carpeta más cercana por encima de esta con una .specs/, si no esta).",
      projectUnexpanded: (v) => `--project ${v} contiene una variable que nunca se expandió — pasa la propia carpeta.`,
      projectMissing: (dir) => `--project ${dir}: esa carpeta no existe — revisa la ruta (solo init crea la carpeta de un proyecto).`,
      projectNotDir: (dir) => `--project ${dir} es un fichero, no una carpeta.`,
      projectEnvMissing: (name, dir) => `${name}=${dir}: esa carpeta no existe — corrige la variable o elimínala (solo init crea la carpeta de un proyecto).`,
      projectEnvNotDir: (name, dir) => `${name}=${dir} es un fichero, no una carpeta — corrige la variable o elimínala.`,
      projectIsSpecs: (label, parent) => `${label} es la carpeta .specs del proyecto ${parent} — indica la propia carpeta del proyecto: ${parent}`,
      version: {
        head: (v) => `dev-spec-driven ${v || "(versión desconocida)"}`,
        cli: (f) => `  CLI:      ${f}`,
        node: (v) => `  Node.js:  ${v}`,
        engineModules: "  motor:    sus módulos (mcp/lib/engine/)",
        engineBundle: (f) => `  motor:    el bundle en un solo fichero ${f} (DEV_SPEC_BUNDLE=1)`,
        engineSkipped: (f, why) => `  motor:    sus módulos — DEV_SPEC_BUNDLE=1, pero el bundle ${f} se ignoró: ${why}`,
        skip: { missing: "ese fichero no existe", "other-version": "se generó para otra versión", stale: "un módulo cambió después de generarlo", broken: "no se pudo cargar" },
        rebuild: (cmd) => `            → ${cmd}`,
        pathIgnored: "  (DEV_SPEC_BUNDLE_PATH ignorado: no es la ruta absoluta de un fichero .js)",
        project: (dir, src) => `  proyecto: ${dir} — ${src}`,
        src: { flag: "indicado con --project", SPEC_PROJECT_DIR: "indicado por SPEC_PROJECT_DIR", CLAUDE_PROJECT_DIR: "indicado por CLAUDE_PROJECT_DIR", nearest: "la carpeta más cercana por encima de esta con una .specs/ de dev-spec", cwd: "la carpeta de trabajo" },
        state: {
          devSpec: (lang) => `            un proyecto dev-spec · idioma: ${lang}`,
          noSpecs: (lang) => `            aún sin .specs/ de dev-spec (init la crea) · idioma: ${lang}`,
          missing: "            la carpeta no existe (init la crea)",
        },
      },
      cmdHelp: {
        options: (list) => `  Sus opciones: ${list}`,
        none: "  No tiene opciones propias.",
        global: "  En todos los comandos: --json · --project <carpeta> · --help (-h) · --version (-V)",
        all: `  Todos los comandos y los detalles: ${DEV_SPEC} help`,
      },
      stdinHint: "leyendo del terminal — escribe o pega el texto y luego Ctrl+D en una línea aparte (Windows: Ctrl+Z y Enter).",
      earsNoFile: (file) => `${file}: ese fichero no existe — ears recibe el nombre de una función, un fichero markdown, --text "…" o - (stdin).`,
      bundleNotOurs: (file) => `${file} ya existe y no es un bundle de dev-spec — no se ha escrito nada. Elige otro --out, o añade --force para sobrescribirlo.`,
      flagTwice: (flag) => `${flag} se indicó más de una vez — admite un solo valor: indícala una vez.`,
      atMost: (n) => `, como máximo ${n}`,
      runHeldOpen: (code) => `⚠ el comando terminó (${code}), pero un proceso que lanzó en segundo plano mantuvo su salida abierta — la ejecución se registró en ese final; lo que ese proceso imprima después no está en la evidencia.`,
      completionGone: (cli) => `${cli} ya no existe y no se encontró una copia más reciente del plugin — guarda de nuevo el script de autocompletado desde la CLI actual (su completion --help explica cómo), o quítalo del perfil de tu shell.`,
      // 1.47 `dev-spec run plan | report` — las claves de en.js (su comentario)
      run: {
        queueHead: (n) => `Pueden ejecutarse ahora, en el orden del roadmap: ${n}`,
        queueItem: (feature, step) => `  ${feature} — siguiente: ${step}`,
        skippedHead: (n) => `Fuera: ${n}`,
        item: (text) => `  ${text}`,
        guard: (level) => `Guardia de aprobaciones: ${level}` + (level === "off" ? ` — el modo ausente la necesita activa: ${DEV_SPEC} init --approval-guard ask` : ""),
        guardianOn: "El gate de dev-guardian es una de las comprobaciones de este proyecto: finish --run lo ejecuta al final de cada función.",
        guardianOff: `El gate de dev-guardian no es una de las comprobaciones de este proyecto — ${DEV_SPEC} init --guardian on`,
        checks: (list) => `Comprobaciones del proyecto: ${list}`,
        noChecks: "Comprobaciones del proyecto: ninguna (meta.checks) — el run no pide ningún finish --run entre funciones.",
        line: (line) => `Escríbelo en Claude Code: ${line}`,
        watchdogOn: "CLAUDE_CODE_RETRY_WATCHDOG está definido aquí: un límite de uso espera en lugar de terminar el run.",
        watchdogOff: "CLAUDE_CODE_RETRY_WATCHDOG no está definido aquí: un límite de uso termina el run. Para esperar hasta 6 h (Claude Code 2.1.301 o posterior), arranca Claude Code con:",
        launch: (shell, line) => `  ${shell}: ${line}`,
        none: "No hay ningún run del piloto automático registrado en este proyecto (.specs/.execution/run.jsonl guarda el último).",
        head: (at, n, away) => `Último run: ${at} — ${n} ${n === 1 ? "función" : "funciones"}` + (away ? ", ausente" : ""),
        ended: { done: "Terminó al final de su cola.", "no-progress": "Terminó: funciones seguidas sin una tarea marcada.", paused: "Terminó en una pausa mientras un agente seguía en marcha.",
          prompt: "Terminó en un mensaje (tuyo, o uno que no esperaba)." },
        noEnd: "No hay final registrado: el run sigue activo, o su sesión terminó sin una parada que vieran los hooks.",
        skipItem: (feature, code, detail) => `  ${feature} — ${code}` + (detail ? `: ${detail}` : ""),
        feature: (feature, end) => `${feature}: ${end}`,
        endLabel: { done: "todas las tareas marcadas", paused: "en pausa", stopped: "se detuvo en un paso tuyo", stalled: "atascada", gone: "ya no activa",
          skipped: "no podía ejecutarse en su turno", prompt: "terminada por un mensaje" },
        notReached: "sin empezar",
        ticked: (list) => `  marcadas en este run: ${list}`,
        pause: (line) => `  su línea: ${line}`,
        why: (code, detail) => `  por qué: ${code}` + (detail ? ` — ${detail}` : ""),
        checkpoints: (list) => `  checkpoints pasados sin ti: ${list}`,
        decisions: (list) => `  decidido a solas desde el inicio (decisions.md): ${list}`,
        check: (name, status) => `  comprobación ${name}: ${status}`,
        checkStatus: { pass: "una ejecución correcta registrada desde su última marca", failed: "su última ejecución registrada falló",
          none: "ninguna comprobación registrada desde su última marca", stale: "su registro ya no cuenta (el comando o el código cambiaron desde entonces)",
          unobserved: "una ejecución correcta que el harness nunca vio (meta.evidence observed)" },
        next: (step) => `  siguiente paso ahora: ${step}`,
        gone: "  ya no es una función activa",
        // 1.60 las paradas: las historias aún por llegar de cada función en la cola, y el plan de `run plan --until`. Las líneas quedan en inglés.
        stop: (story, title, open) => `    ${story}` + (title ? ` — ${title}` : "") + ` — ${open} ${open === 1 ? "tarea abierta" : "tareas abiertas"} hasta su última tarea`,
        stopsMore: (n) => `    ${n} más`,
        untilHint: `Para parar antes: /executeTask <feature> --autopilot until <historia> (una de las historias de arriba), o el roadmap hasta una función: /executeTask --autopilot run until <feature> — ${DEV_SPEC} run plan --until <historia|función> muestra la línea.`,
        untilStory: (feature, story, open, checkpoint) => `Hasta ${story} (${feature}): ${open} ${open === 1 ? "tarea abierta" : "tareas abiertas"}` + (checkpoint ? `, hasta el checkpoint "${checkpoint}"` : "") + ".",
        untilFeature: (feature, queue, taken) => `Hasta ${feature}: el run toma ${queue || "—"}` + (taken ? ` y para después de ${feature}.` : ` — ${feature} queda fuera ahora (arriba): el run para antes de ella.`),
        untilReport: (feature) => `Debía parar después de ${feature}.`,
        // 1.61 la estimación del run plan y el run report --history. Los códigos de final y de salto quedan en inglés.
        estimate: (minutes, tasks, mpt, samples) => { const h = Math.floor(minutes / 60), m = minutes % 60; const d = h ? `${h} h` + (m ? ` ${m} min` : "") : `${m} min`; return `Estimación: ~${d} para ${tasks} ${tasks === 1 ? "tarea pendiente" : "tareas pendientes"} al ritmo reciente (${mpt} min por tarea, la mediana de ${samples} ${samples === 1 ? "función" : "funciones"} de runs anteriores).`; },
        noEstimate: "Estimación: aún ninguna — ningún run en este proyecto registró sus tiempos (dev-spec-driven los registra desde la 1.61).",
        historyNone: "No hay ningún run del piloto automático registrado en este proyecto (.specs/.execution/runs.jsonl guarda los últimos 100).",
        historyHead: (n) => `Runs del piloto automático registrados aquí: ${n}, del más reciente al más antiguo`,
        historyRun: (at, endAt, n, ended, away, until, last) => `${at}` + (endAt ? ` → ${endAt}` : "") + ` — ${n} ${n === 1 ? "función" : "funciones"}` + (away ? ", ausente" : "") + (until ? `, hasta ${until}` : "") + (last ? " (el último run)" : "") + ` — ${ended}`,
        historyFeature: (feature, end, ticked) => `${feature}: ${end}` + (ticked ? ` (${ticked} ${ticked === 1 ? "marcada" : "marcadas"})` : ""),
        historyNoEnd: "sin final registrado",
        historyMore: (n) => `+${n} más antiguos`,
        pace: (mpt, samples) => `Ritmo reciente: ${mpt} min por tarea (la mediana de los últimos ${samples} ${samples === 1 ? "final de función" : "finales de función"} con tareas marcadas).`,
        noPace: "Ritmo reciente: aún ninguno — ningún run en este proyecto registró sus tiempos.",
      },
    },

    gates: {
      empty: "sin contenido además de los títulos",
      more: (n) => `+${n} más`,
      placeholdersNone: "ningún placeholder de la plantilla en la fase actual",
      placeholdersFail: (list) => `placeholders de la plantilla sin rellenar en la fase actual (o en una anterior): ${list}`,
      placeholdersLater: (list) => `las fases siguientes aún son plantilla (todavía no bloquea): ${list}`,
      traceDeferred: (files) => `aún no trazado — sigue siendo la plantilla de una fase posterior: ${files} (sus referencias de plantilla no son erratas ni bloquean esta fase); se traza cuando se escriba`,
      earsPlaceholder: (list) => `El criterio aún tiene placeholder(s) de la plantilla ${list} — escribe el disparador/comportamiento real.`,
      constitutionUnfilled: "la sección Verificación de la Constitución falta o está sin rellenar",
      checkLine: (id, detail) => `  ✗ ${id}${detail ? " — " + detail : ""}`,
      approveRefused: (phase, slug, ids, lines) => `No se puede aprobar '${phase}' de '${slug}' — verificaciones que fallan: ${ids}.\n${lines}\nCorrígelas (detalles: /spec-doctor ${slug} · ${DEV_SPEC} doctor ${slug}). force: true (CLI: --force) solo cuando el usuario acepta explícitamente estas verificaciones que fallan — la aprobación queda registrada igualmente, marcada como forzada.`,
      approveNothing: (phase, slug, file) => `Nada que aprobar: '${phase}' no tiene artefacto en '${slug}' (${file} no existe, o su track está desactivado) — ni con force.`,
      approveUnreadable: (phase, slug, file) => `Nada que aprobar: ${file} en '${slug}' no se puede leer (una carpeta con ese nombre, sin permiso u otro programa que lo tiene abierto) — conviértelo en un fichero legible y luego aprueba '${phase}'.`,
      reasonRequired: (phase, slug) => `No se puede forzar '${phase}' de '${slug}' sin un motivo: deferral-markers está entre las verificaciones que fallan, y mantener un marcador es una decisión del usuario — con su motivo, en sus palabras (CLI: --reason).`,
      approveForced: (ids) => `Aprobado con force — las verificaciones que fallan quedan registradas con la aprobación: ${ids}.`,
      phaseOrder: (list, slug, first) => `hay fases anteriores aún sin aprobar: ${list} — apruébalas primero, en orden (/approve ${slug} ${first})`,
      phaseOrderChanged: (list, slug, first) => `hay fases anteriores cambiadas desde su aprobación: ${list} — revísalas (spec_impact) y vuelve a aprobarlas primero, en orden (/approve ${slug} ${first})`,
      roadmapUnreadable: (detail) => `${detail} Nada registrado: los roles de aprobación y las comprobaciones del proyecto que guarda este fichero no se pueden leer — las aprobaciones, revocaciones y spec_finish se rechazan hasta que se repare (¿marcadores de conflicto de un merge? resuélvelos; ${DEV_SPEC} merge-state --install lo fusiona por su significado a partir de entonces).`,
      roadmapCheck: (detail) => `${detail} Los roles de aprobación y las comprobaciones del proyecto que guarda no se pueden leer: las aprobaciones, revocaciones y spec_finish se rechazan hasta que se repare.`,
      forcedGates: (list) => `aprobado con force pese a verificaciones que fallan: ${list}`,
      finishRootCause: "bug.md → Causa Raíz sin rellenar — ninguna corrección antes de conocer la causa",
      finishPlaceholders: (list) => `placeholders de la plantilla sin rellenar en la cadena de la spec: ${list}`,
      finishChanged: (list) => `modificados tras su aprobación (revisar y volver a aprobar): ${list}`,
      bugGate: (n, first) => `La tarea ${n} aún no puede completarse: bug.md → Causa Raíz está sin rellenar. Ninguna corrección antes de que la causa raíz esté escrita en bug.md — haz primero la tarea ${first} (encuentra la causa raíz con evidencia y escríbela allí).`,
      bugGateFirst: (n, first) => `La tarea ${n} aún no puede completarse: bug.md → Causa Raíz está sin rellenar y ninguna tarea la escribe — solo la tarea ${first} puede completarse hasta que la causa raíz esté escrita en bug.md (ninguna corrección antes de la causa raíz).`,
      bugGateFix: (n) => `La tarea ${n} aún no puede completarse: pone en verde la prueba de regresión — es una corrección — y bug.md → Causa Raíz está sin rellenar. Escribe allí primero la causa raíz, con su evidencia (ninguna corrección antes de que la causa raíz esté escrita en bug.md).`,
      bugGateTicked: (n, rc) => `La tarea ${n} aún no puede completarse: bug.md → Causa Raíz sigue vacía — la tarea ${rc} está marcada, pero lo que entrega es esa sección. Escribe allí la causa raíz, con su evidencia (ninguna corrección antes de que la causa raíz esté escrita en bug.md).`,
      portHeld: (n, a, slug) => `La tarea ${n} espera a la tarea ${a} (+port — primero portar, después mejorar: el trabajo de portar espera a la línea base, una mejora a la verificación diferencial). No se registró nada. Marca primero la tarea ${a} con la ejecución de su _Verify:_ (${DEV_SPEC} done ${slug} ${a} --run); si la tarea ${n} va antes, muévela allí en tasks.md — un cambio del plan, aprobado de nuevo.`,
      portHeldUnverified: (n, a, slug) => `La tarea ${n} espera a la tarea ${a} (+port): la tarea ${a} está marcada pero no verificada — solo una ejecución correcta de su _Verify:_ abre la barrera (${DEV_SPEC} done ${slug} ${a} --run; una tarea [PORT] sin un _Verify:_ ejecutable nunca la abre). No se registró nada.`,
      portHeldShared: (n, a, slug, k) => `La tarea ${n} espera a la tarea [PORT] con el número ${a} (+port — primero portar, después mejorar), y hay ${k} tareas con el número ${a}, así que una ejecución registrada para la #${a} solo llega a una de ellas. No se registró nada. Renumera las tareas en .specs/${slug}/tasks.md para que cada número sea único (un cambio del plan: /spec ${slug} tasks; doctor: duplicate-tasks), vuelve a aprobar la fase tasks (/approve ${slug} tasks) y registra después la ejecución de la tarea ${a}.`,
      rootCauseTaskEmpty: (n) => `La tarea ${n} está marcada, pero bug.md → Causa Raíz sigue vacía — escribe allí la causa raíz, con su evidencia: las tareas siguientes (la prueba de regresión, la corrección) siguen rechazadas hasta que esté escrita.`,
      fill: (file, what, hint) => `Rellena ${file} — ${what}; luego ${hint}.`,
      fillMissing: "aún no existe",
      fillEmpty: "no tiene contenido además de los títulos",
      fillPlaceholders: (n, first) => `${n} placeholder(s) de la plantilla sin rellenar (primero: ${first})`,
      uiLibrary: "[UI] Antes del diseño: si esta sesión tiene las herramientas de una biblioteca de UI (`search_references`, `find_ui_references`), hazle una pregunta por vista y escribe en Estados de la Interfaz las referencias usadas — references/ui-design-patterns.md → Real screens first. Sin ninguna: sigue.",
      fillHint: {
        "classification.md": (slug) => `confirma los tracks y escribe el radio de impacto y las etiquetas de cumplimiento (/spec ${slug}), luego /approve ${slug} classification`,
        "requirements.md": (slug) => `compruébalo con /clarify ${slug} y ears_validate (${DEV_SPEC} ears ${slug})`,
        "bug.md": (slug) => `escribe la Reproducción y la Causa Raíz con evidencia (/spec-doctor ${slug})`,
        "design.md": (slug) => `ejecuta /spec-doctor ${slug} (secciones obligatorias, Verificación de la Constitución)`,
        "test-plan.md": (slug) => `comprueba la cobertura de los ACs con trace_check (${DEV_SPEC} trace ${slug})`,
        "eval-plan.md": (slug) => `define los umbrales y la baseline, luego /spec-doctor ${slug}`,
        "tasks.md": (slug) => `desglosa el diseño en tareas reales (/spec ${slug} tasks), luego trace_check`,
        "change.md": (slug) => `escribe el resumen, 1–3 criterios EARS, el enfoque y 1–3 tareas, cada una con un comando _Verify:_, y luego aprueba el plan en una sola llamada — spec_approve {name: "${slug}", through: "tasks"} (/approve ${slug} --through tasks; CLI: ${DEV_SPEC} approve ${slug} --through tasks)`,
        default: (slug) => `/spec-doctor ${slug}`,
      },
      approveClassification: (slug) => `Confirma y aprueba la clasificación — /approve ${slug} classification.`,
      fixGate: (phase, list, slug) => `Antes de aprobar '${phase}', corrige lo que el gate de aprobación rechazaría: ${list} — después /approve ${slug} ${phase}.`,
      gateWouldRefuse: (phase, ids) => `aprobar '${phase}' sería rechazado (${ids})`,
      noRealTasks: "solo las tareas de la plantilla — divide el diseño en al menos una tarea real propia",
      testsNotInCode: (list) => `pruebas planeadas que ningún fichero de prueba nombra todavía: ${list} — escribe cada prueba que falla con su T-ID en el nombre (trace_check {code: true} las encuentra)`,
      testsNotInCodeSignOff: (list) => `pruebas planeadas que ningún fichero de prueba nombra todavía: ${list} — la implementación ya empezó: comprueba que cada una existe con su T-ID en el nombre de la prueba (test("T-01 …")) para que trace_check {code: true} la encuentre`,
      noPlannedTests: "test-plan.md no lista ningún T-ID — planea las pruebas primero",
      evalSetsSample: "evals/golden.json sigue siendo el conjunto de ejemplo del scaffold — escribe los casos golden de esta función, ejecuta el harness y registra la baseline",
      evalSetsMissing: "evals/golden.json no existe o no tiene ítems de eval ({\"items\": […]}) — escribe primero el conjunto golden de esta función",
      testsGateChecks: (ids) => `(el gate de aprobación comprueba esto: ${ids})`,
      testsStale: (day, missing, plans) => `La aprobación de la Fase 4 del ${day} ya no cubre el plan (${[missing ? `planeadas después: ${missing}` : null, plans ? `aprobación cambiada después: ${plans}` : null].filter(Boolean).join("; ")}) — hay que aprobar de nuevo la fase tests.`,
      changedSincePreview: (phase, slug, grown) => (grown
        ? `No se registró nada: desde que se pidió al usuario confirmar '${phase}' de '${slug}', su gate falla más comprobaciones (${grown}) de las que nombraba la pregunta — vuelve a preguntarle.`
        : `No se registró nada: '${phase}' de '${slug}' cambió después de pedir al usuario que la confirmara — su confirmación cubría la versión que se le mostró. Vuelve a preguntarle, para que confirme lo que hay ahora.`),
      clarifyPlaceholders: (file, n, list) => `Sustituye los ${n} placeholder(s)/TBD de la plantilla en ${file}: ${list}`,
      hookPlaceholders: (n, list, file = "requirements.md") => `Placeholders de la plantilla: ${n} sin rellenar en ${file} (${list}) — sustitúyelos antes de aprobar ${file === "change.md" ? "el plan" : "los requisitos"}.`,
    },

    brownfield: {
      notFolder: (p) => `${p} no es una carpeta (no existe, o es un fichero) — nada que analizar; revisa la ruta.`,
      frameworks: (list) => `  frameworks: ${list}`,
      routeLine: (method, p, loc) => `    ${method.padEnd(7)} ${p}  (${loc})`,
      moreRoutes: (n) => `    … ${n} más (--json las lista, hasta el límite)`,
      routesTruncated: (shown, total) => `Se muestran las primeras ${shown} de ${total} rutas — el recuento de endpoints las incluye todas.`,
      readCapped: (n) => `Solo se leyeron los primeros ${n} ficheros de código (rutas, nombres de variables de entorno, pistas de pruebas) — esas listas pueden estar incompletas.`,
      tests: (n, fws) => `  pruebas: ${n} fichero(s) · frameworks: ${fws}`,
      entrypoints: (list) => `  puntos de entrada: ${list}`,
      env: (list, more) => `  variables de entorno (solo nombres): ${list}` + (more ? ` … +${more}` : ""),
      migrations: (n, dirs) => `  migraciones/esquema: ${n} fichero(s)` + (dirs ? ` — ${dirs}` : ""),
      none: "ninguno",
      coverageTests: (n) => `  ficheros de prueba (aparte, no cuentan): ${n}`,
      coverageFolder: (folder, covered, files, pct) => `  ${folder.padEnd(24)} ${String(covered + "/" + files).padStart(9)}  ${pct}%`,
      root: "(raíz)",
      coverageUnmatched: (list) => `  ⚠ entradas _Implements:_ que no nombran nada en el disco: ${list}`,
      coverageNonCode: (list) => `  · entradas _Implements:_ que nombran pruebas o ficheros que no son código (no cuentan): ${list}`,
      integrationPlanPlaceholder: "integration-plan.md sigue siendo la plantilla — rellena los puntos de integración, las modificaciones y los riesgos antes de implementar",
      integrationPlanOk: "plan de integración rellenado",
    },
    importSpec: {
      note: (tool, rel, date) => `> Importado de ${tool} \`${rel}\` el ${date}.`,
      unknownTool: (tool, known) => `Formato de spec desconocido '${tool}'. Conocidos: ${known}.`,
      pathRequired: "falta la ruta — la carpeta (o un fichero) de la spec a importar.",
      outside: (p) => `'${p}' está fuera del proyecto — spec_import solo lee dentro de la carpeta del proyecto.`,
      notFound: (p) => `'${p}' no encontrado.`,
      hidden: (p, part) => `'${p}' está en una carpeta oculta o es un fichero oculto (${part}) — spec_import no lee ninguno salvo los de los importadores: .kiro/, .cursor/, .cursorrules, .fluidplan/, .agent/ (Codex), .claude/plans/.`,
      notSource: (p) => `'${p}' no es una fuente de spec que spec_import lea — indica un fichero .md / .markdown / .mdc / .txt / .json / .yaml / .yml, o la carpeta de la fuente.`,
      nothing: (tool, p) => `No se encontraron ficheros de spec ${tool} en '${p}'.`,
      nothingSpecKit: (p) => `No se encontraron ficheros de spec spec-kit en '${p}' — una función de Spec Kit es una carpeta con spec.md o tasks.md (normalmente specs/<nnn-name>/): importa esa carpeta.`,
      exists: (slug) => `La función '${slug}' ya existe — la importación nunca la sobrescribe. Indica otro nombre.`,
      tooLarge: (rel, max) => `${rel} tiene más de ${max} caracteres — demasiado grande para importarlo entero (la parte que pasa del límite, incluidos los pasos de un plan, se perdería). Divídelo o acórtalo y vuelve a importarlo; no se creó nada.`,
      noUsableTitle: (title) => `El título del documento '${title}' no tiene caracteres utilizables (a-z, 0-9) para un nombre de carpeta — indica el nombre de la función (name; CLI: --name "<función>").`,
      featureTitle: (name) => `# Función: ${name}`,
      tasksTitle: (name) => `# Tareas: ${name}`,
      summary: "## Resumen",
      summaryPlaceholder: "[1-2 frases: qué hace y por qué importa]",
      stories: "## Historias de Usuario",
      story: (n, pri, title) => `### US-${n}${pri ? ` (${pri})` : ""}: ${title}`,
      criteria: "#### Criterios de Aceptación (EARS)",
      functional: "## Requisitos Funcionales",
      entities: "## Entidades Clave",
      success: "## Criterios de Éxito",
      edge: "## Casos Límite y Manejo de Errores",
      original: (tool, text) => `<!-- ${tool}: ${text} -->`,
      notEars: "[NEEDS CLARIFICATION: aún no es una frase EARS — añade su disparador (CUANDO/SI) y la respuesta del sistema]",
      noCriteria: "[NEEDS CLARIFICATION: esta historia no tiene criterios de aceptación]",
      optional: "(opcional)",
      modified: "(modificado)",
      importedNotes: "## Notas importadas",
      otherTasks: "## Otras tareas",
      ears: { while: "MIENTRAS", when: "CUANDO", if: "SI", where: "DONDE", then: "ENTONCES", shall: "EL SISTEMA DEBE", not: "NO", ensure: "EL SISTEMA DEBE garantizar que" },
      wNotEars: (ids) => `no convertidos a EARS (texto conservado, marcado [NEEDS CLARIFICATION]): ${ids}`,
      wNoCriteria: (ids) => `historias sin criterios de aceptación: ${ids}`,
      wNoCriteriaAtAll: "el origen no tiene criterios de aceptación — requirements.md aún no define ningún AC: escríbelos antes de aprobar los requisitos (hasta entonces, un plan de pruebas +tdd recibe una fila genérica)",
      wUnknownRef: (task, ref) => `tarea ${task}: la referencia _Requirements:_ '${ref}' no corresponde a ningún criterio importado — se conserva tal cual`,
      wUnknownRefLine: (line, ref) => `tasks.md, línea ${line}: la referencia _Requirements:_ '${ref}' no corresponde a ningún criterio importado — se conserva tal cual`,
      wCarried: (list) => `copiado tal cual, sin correspondencia con historias o criterios (revísalo): ${list}`,
      wNoRefs: "las tareas importadas no tienen referencias _Requirements:_ — añádelas para que trace_check asocie cada AC a una tarea",
      wPortNoFence: (slug) => `+port: el tasks.md importado no tiene tarea de línea base ni verificación diferencial, así que la barrera no retiene nada — deja que add_track las escriba: ${DEV_SPEC} add-track ${slug} port --remove y después ${DEV_SPEC} add-track ${slug} port (añadidas tras las tareas importadas: mueve la línea base al principio — references/port-patterns.md)`,
      wNoTasks: "el origen no tiene tasks.md — se conservó el tasks.md del scaffold (los _Requirements:_ / _Makes green:_ de la plantilla limitados a los criterios importados)",
      taskAcPlaceholder: "[un criterio importado que prueba esta tarea]",
      taskTestPlaceholder: "[la prueba planificada que esta tarea pone en verde]",
      wNoDesign: (file) => `el origen no tiene ${file} — se conservó el design.md del scaffold`,
      wNoRequirements: (file) => `no se encontraron requisitos en ${file}`,
      wRemoved: (name) => `el requisito REMOVED '${name}' no se importó`,
      wRenamed: (from, to) => `requisito RENAMED '${from}' → '${to}' (importado con el nombre nuevo)`,
      wSkipped: (files) => `no importados (se quedan donde están): ${files}`,
      more: (n) => `+${n} más`,
      skDocs: { research: "Investigación", dataModel: "Modelo de datos", contracts: "Contratos", open: "Preguntas abiertas de quickstart.md" },
      skFrom: (file) => `> De spec-kit \`${file}\`.`,
      wNoPlanDocs: (file) => `no hay ${file} en el origen — design.md tiene los documentos de diseño encontrados a su lado (investigación, modelo de datos, contratos) sin el plan`,
      wUncoveredFr: (list) => `requisitos funcionales que ningún escenario de aceptación cubre — quedaron como texto en "Requisitos Funcionales", así que ninguna tarea ni prueba los traza: ${list}. Convierte cada uno en un criterio EARS con un ID de AC (o cítalo en uno) antes de aprobar los requisitos`,
      wFrCriteria: (story, list) => `los requisitos funcionales que ningún escenario de aceptación cubre pasaron a ser criterios EARS de la historia ${story} (cada original queda en un comentario) — revisa la redacción de cada uno y dale una tarea: ${list}`,
      wUnreadable: (file) => `${file} apunta fuera del proyecto — omitido`,
      done: (tool, rel, slug, label, lang) => `Importado de ${tool} ${rel} → función '${slug}' [${label}] (${lang})`,
      mapping: (n, sample) => `  correspondencia: ${n} ID(s)` + (sample ? ` — ${sample}` : ""),
    },

    importSteering: {
      note: (tool, rel, date) => `<!-- Importado de ${tool} ${rel} el ${date}. -->`,
      nothing: (tool, where) => `No se encontraron ficheros ${tool} en ${where}.`,
      featureArgs: (args, tool) => `${args}: una importación ${tool} escribe ficheros en .specs/steering/, no una función — omítelo.`,
      skipped: (from, why) => `${from}: no importado — ${why}`,
      reasons: {
        exists: (file) => `.specs/steering/${file} ya existe (nunca se sobrescribe — renómbralo o bórralo e importa de nuevo)`,
        template: (file) => `.specs/steering/${file} ya existe — sigue siendo la plantilla que escribió spec_init: bórralo e importa de nuevo (nunca se sobrescribe)`,
        duplicate: (file) => `otro fichero de esta importación ya dio ${file}`,
        name: () => "su nombre no tiene caracteres utilizables (a-z, 0-9) para un fichero de steering",
        "too-large": (file, max) => `tiene más de ${max} caracteres`,
        empty: () => "no tiene contenido",
        outside: () => "apunta fuera del proyecto",
        unreadable: () => "no es un fichero legible",
        own: () => "es el fichero de reglas del propio dev-spec (escrito por `rules cursor`), no steering del proyecto",
      },
      wOthers: (list) => `no importado (no es un fichero de steering; una subcarpeta se importa por su propia ruta): ${list}`,
      wMode: (from, mode) => `${from}: inclusion '${mode}' no tiene equivalente en dev-spec — se lee como manual (el brief de una tarea lo lista como disponible bajo petición)`,
      wGlobs: (from, list) => `${from}: glob(s) con los dos tipos de comillas dejados fuera de fileMatchPattern: ${list}`,
      wLimit: (n, max) => `${n} fichero(s) más no importado(s) — una importación admite como máximo ${max}; importa el resto por su ruta`,
      done: (tool, n, m) => `Importado de ${tool} → ${n} fichero(s) de steering en .specs/steering/` + (m ? `, ${m} omitido(s)` : ""),
      line: (file, from, inclusion, patterns) => `  ${file} ← ${from} (${inclusion}${patterns ? ": " + patterns : ""})`,
      dryRun: "Simulación — no se escribió nada.",
      would: (tool, rel, slug, label, lang) => `Importaría de ${tool} ${rel} → función '${slug}' [${label}] (${lang})`,
      wouldSteering: (tool, n, m) => `Importaría de ${tool} → ${n} fichero(s) de steering en .specs/steering/` + (m ? `, ${m} omitido(s)` : ""),
      counts: (c) => `  ${c.stories} historia(s), ${c.criteria} criterio(s), ${c.tasks} tarea(s), ${c.decisions} decisión(es)`,
      previewFile: (file, chars, cut) => `  ${file} — ${chars} caracteres${cut ? " (vista previa recortada)" : ""}`,
      jsonHint: "--json muestra el contenido de cada fichero (una vista previa acotada).",
    },

    appendTasks: {
      heading: "Fase: Convergencia",
      checkpoint: "las tareas de convergencia están completadas y verificadas — la spec y el código vuelven a coincidir.",
      noTasks: "Indica al menos una tarea: tasks = [{ text, requirements?, implements?, verify?, makesGreen?, expectFail?, size?, depends?, story?, parallel? }].",
      noText: (i) => `Tarea ${i}: el texto es obligatorio.`,
      badStory: (i, v) => `Tarea ${i}: story debe ser US<n> (p. ej., US1) o shared (recibido '${v}').`,
      badPath: (i, p) => `Tarea ${i}: las rutas de _Implements:_ deben ser relativas a la raíz del proyecto, sin '..' (recibido '${p}').`,
      badVerify: (i) => `Tarea ${i}: _Verify:_ debe ser un comando de una sola línea.`,
      placeholderVerify: (i, v) => `Tarea ${i}: '${v}' se lee como un marcador de posición, no como un comando (un _Verify:_ entre [corchetes] se ignora) — indica el comando real (para una prueba de shell, 'test …' en lugar de '[ … ]').`,
      unstorable: (i, marker) => `Tarea ${i}: su ${marker} no se leería desde tasks.md tal como se dio — deja los marcadores fuera del texto de la tarea, ',' y ';' fuera de las rutas, y '_ ' fuera de rutas y comandos.`,
      phantom: (list, file = "requirements.md") => `Criterios de aceptación desconocidos (no están en ${file}): ${list}. No se ha escrito nada — corrige los IDs o añade primero los criterios.`,
      badHeading: "el encabezado debe ser una sola línea de texto.",
      constraintsHeading: (h) => `'${h}' contiene las restricciones que respetan todas las tareas, no tareas — elige un encabezado de fase. No se ha escrito nada.`,
      inactiveHeading: (h, track) => `'${h}' es la sección de tareas del track ${track}, que está inactivo — vuelve a añadir el track o elige otro encabezado. No se ha escrito nada.`,
      unsafe: (n) => `No se pudo añadir con seguridad: ${n ? `la tarea ${n} no se leería tal como se escribió` : "las tareas existentes cambiarían"} (¿un comentario o bloque de código sin cerrar cerca del final de la fase?). No se ha escrito nada.`,
      reapprove: (slug, file = "tasks.md") => `${file} cambió después de su aprobación — revisa las nuevas tareas y vuelve a aprobar: /approve ${slug} tasks.`,
      appended: (heading, created, file = "tasks.md") => `Añadido a ${file} → '${heading}'${created ? " (nueva fase)" : ""}:`,
      oneTaskPerCall: "append-tasks admite un --task por llamada — vuelve a ejecutarlo para la siguiente tarea (spec_append_tasks admite una lista).",
      oneValue: (flag) => `append-tasks admite --${flag} una sola vez por llamada — ${flag === "verify" ? "une las comprobaciones en un solo comando (a && b)" : "indica un único valor"}. No se ha escrito nada.`,
      badSize: (i, v) => `Tarea ${i}: size debe ser uno de XS, S, M, L, XL (recibido '${v}').`,
      badTestId: (i, v) => `Tarea ${i}: makesGreen admite IDs de pruebas planificadas (T-01, T-2 …) (recibido '${v}').`,
      phantomTests: (list) => `Pruebas desconocidas (no planificadas en test-plan.md): ${list}. No se ha escrito nada — corrige los T-IDs o planifica primero las pruebas.`,
      noTestPlan: (slug) => `makesGreen necesita un plan de pruebas: .specs/${slug}/test-plan.md no existe (añade primero +tdd). No se ha escrito nada.`,
    },

    taskDeps: {
      doctorOk: (n) => `${n} tarea(s) declaran _Depends:_ — cada una nombra una tarea activa, sin ciclos`,
      doctorFail: (list) => `${list} — corrige los marcadores _Depends:_ en tasks.md (números de tareas del mismo tasks.md: \`_Depends: 3, 5_\`)`,
      invalid: (n, tok) => `tarea ${n}: _Depends:_ '${tok}' no es un número de tarea`,
      phantom: (n, d) => `la tarea ${n} depende de la #${d}, que ninguna tarea activa tiene`,
      self: (n) => `la tarea ${n} depende de sí misma`,
      cycle: (list) => `tareas que se esperan entre sí (un ciclo): ${list}`,
      roadmapBlocked: (list) => `ninguna tarea abierta puede empezar (dependencias entre tareas): ${list}`,
      waitLine: (n, deps) => `#${n} espera a ${deps}`,
      blocked: (list, slug) => `Ninguna tarea pendiente puede empezar — cada una espera una dependencia que no está hecha: ${list}. Un ciclo o un _Depends:_ que no nombra ninguna tarea nunca se resuelve: corrige los marcadores _Depends:_ en .specs/${slug}/tasks.md (/spec-doctor ${slug} → task-deps).`,
      tickedEarly: (n, list) => `La tarea ${n} se marcó con sus dependencias ${list} aún pendientes — queda marcada como se pidió (una marca refleja lo que pasó); comprueba que no necesitaba su trabajo, o complétalas a continuación.`,
      briefHeading: "## Depende de",
      briefStatus: { done: "hecha", open: "pendiente", missing: "no existe" },
      briefOpenNote: "⚠ Algunas siguen pendientes — esta tarea se planificó para empezar después de ellas: responde NEEDS_CONTEXT si necesita su resultado.",
      badDepends: (i, v) => `Tarea ${i}: depends admite números de tarea (3 o #3) (recibido '${v}').`,
      selfDepends: (i, n) => `La tarea ${i} lleva aquí el número ${n} y dependería de sí misma. No se ha escrito nada.`,
      phantomDepends: (i, list, first, last) => `Tarea ${i}: depends no nombra ninguna tarea: ${list} — indica el número de una tarea activa, o de una tarea de esta llamada (aquí numeradas ${first === last ? first : first + "–" + last}). No se ha escrito nada.`,
      cycleDepends: (list) => `Las dependencias formarían un ciclo: ${list}. No se ha escrito nada.`,
      cliWaves: (n) => `Oleadas (${n}):`,
      cliWave: (k, list) => `  ${k}. ${list}`,
      cliNoWave: "  (ninguna tarea pendiente puede empezar)",
      cliCycles: (list) => `  ⚠ ciclo: ${list}`,
      cliBlocked: (list) => `  ⚠ bloqueadas: ${list}`,
      cliSkipped: (list) => `  en espera: ${list}`,
    },

    planGate: {
      notApproved: (slug, file) => `El plan (${file}) aún no está aprobado: esta tarea no es para implementar — muestra el plan al usuario y pídele su aprobación (spec_next_action {name: "${slug}"} · ${DEV_SPEC} next-action ${slug} indica el paso).`,
      tickedEarly: (n, slug) => `La tarea ${n} se marcó antes de que el plan estuviera aprobado — muestra el plan al usuario y pídele su aprobación antes de la tarea siguiente (spec_next_action {name: "${slug}"} · ${DEV_SPEC} next-action ${slug} indica el paso).`,
    },

    impact: {
      reopenTasks: "reopen se aplica a requirements, design, test-plan y eval-plan — un cambio en tasks.md se revisa y se vuelve a aprobar; no reabre nada.",
      changePhase: (phase, slug) => `'${slug}' es un cambio: sus criterios y sus tareas son un solo fichero, change.md, aprobado como el plan (fase tasks) — no hay fase ${phase}. spec_impact {name: "${slug}"} (fase tasks, la predeterminada) compara ambos: los criterios por ID, las tareas por número.`,
      retireTests: {
        retireHint: (list, slug, phase, offer) => `Pruebas eliminadas que aún ponen en verde algunas tareas — ${list}: no rehagas esas tareas; quita el T-ID de su _Makes green:_ o apúntalo a la prueba que la sustituye.` +
          (offer ? ` --reopen registra la solicitud de cambio sin desmarcarlas (${DEV_SPEC} impact ${slug} --phase ${phase} --reopen).` : ""),
        retireNote: (list) => `Las pruebas eliminadas no se rehacen — aún nombradas en _Makes green:_: ${list}: quita el T-ID de esas tareas, o apúntalo a la prueba que la sustituye.`,
        recordedRetire: (n, list, slug, phase) => `Solicitud de cambio #${n} registrada — nada desmarcado: las tareas de una prueba eliminada no se rehacen. Aún nombradas en _Makes green:_: ${list}: quita el T-ID de esas tareas, o apúntalo a la prueba que la sustituye; después vuelve a aprobar: /approve ${slug} ${phase}.`,
      },
      missing: (file, slug) => `No se encontró ${file} en '${slug}' — nada que comparar.`,
      neverApproved: (phase, slug) => `'${phase}' nunca se aprobó en '${slug}' — no hay versión aprobada con la que comparar. Apruébala primero: /approve ${slug} ${phase}.`,
      fingerprintOnly: (phase, slug) => `Esta aprobación es anterior al historial de cambios: solo se registró su huella, así que no se puede listar qué cambió. Vuelve a aprobar para iniciar el historial: /approve ${slug} ${phase}.`,
      noFingerprint: (phase, slug) => `Esta aprobación es anterior a las huellas de contenido: no se registró nada de la versión aprobada, así que no se puede saber si cambió ni qué (la fecha de un fichero no es prueba — un clon o una copia la restablece). Vuelve a aprobar para empezar a seguirla: /approve ${slug} ${phase}.`,
      reopenNeedsSnapshot: (phase) => `No se ha reabierto nada: sin una instantánea de '${phase}' aprobada no se pueden determinar las tareas afectadas.`,
      nothingNew: "Nada nuevo desde la última reapertura sobre esta aprobación — no se ha cambiado nada.",
      nothingToReopen: (changed) => (changed ? "Nada que reabrir: la edición no cambió ningún criterio ni sección (solo texto fuera de ellos) — no se ha cambiado nada."
        : "Nada ha cambiado desde la aprobación — nada que reabrir."),
      designFingerprintOnly: (slug) => `design.md también ha cambiado desde la aprobación, pero esta aprobación no guardó una instantánea de él (solo su huella), así que no se puede listar qué cambió allí. Vuelve a aprobar para iniciar su historial: /approve ${slug} design.`,
      reopenDesignUnknown: "No se ha reabierto nada: design.md ha cambiado, pero sin una instantánea de él tal como se aprobó no se pueden determinar las tareas afectadas.",
      reopened: (list, slug, phase) => `Reabiertas ${list}: desmarcadas y con su evidencia marcada como obsoleta — rehazlas con evidencia nueva y vuelve a aprobar: /approve ${slug} ${phase}.`,
      retireItem: (id, tasks, tests) => `${id} → ${[tasks.length ? "tareas " + tasks.join(", ") : "", tests.length ? "pruebas " + tests.join(", ") : ""].filter(Boolean).join(" · ")}`,
      retireHint: (list, slug, phase, offer) => `Criterios eliminados aún citados — ${list}: no rehagas esas tareas; elimínalas (y las filas de prueba) o apúntalas al criterio que lo sustituye.` +
        (offer ? ` --reopen registra la solicitud de cambio sin desmarcarlas (${DEV_SPEC} impact ${slug} --phase ${phase} --reopen).` : ""),
      retireNote: (list) => `Los criterios eliminados no se rehacen — aún citados: ${list}: elimina esas tareas y filas de prueba, o apúntalas al criterio que lo sustituye.`,
      recordedRetire: (n, list, slug, phase) => `Solicitud de cambio #${n} registrada — nada desmarcado: las tareas de un criterio eliminado no se rehacen. Aún citados: ${list}: elimina esas tareas y filas de prueba, o apúntalas al criterio que lo sustituye; después vuelve a aprobar: /approve ${slug} ${phase}.`,
      recordedOnly: (n, slug, phase) => `Solicitud de cambio #${n} registrada — ninguna tarea completada se ha visto afectada. Revísala y vuelve a aprobar: /approve ${slug} ${phase}.`,
      reopenHint: (slug, phase) => `Para desmarcar las tareas completadas afectadas y marcar su evidencia como obsoleta: ${DEV_SPEC} impact ${slug} --phase ${phase} --reopen (spec_impact {reopen: true}).`,
      nextHint: (slug, phases) => `Mira primero qué afecta la edición con spec_impact (${phases.map((p) => `${DEV_SPEC} impact ${slug} --phase ${p}`).join(" · ")}).`,
      doctorChanged: (list, slug, phases) => `modificado(s) tras su aprobación: ${list} — mira qué afecta la edición con spec_impact (${phases.map((p) => `${DEV_SPEC} impact ${slug} --phase ${p}`).join(" · ")}) y vuelve a aprobar`,
      doctorChangedPlain: (list, slug) => `modificado(s) tras su aprobación: ${list} — revisa y vuelve a aprobar (/approve ${slug} <fase>)`,
      staleNote: (n, slug, runnable) => `Tarea ${n}: su evidencia es anterior a un cambio de la spec (spec_impact la reabrió) — sigue sin verificar hasta que se registre ` +
        (runnable ? `una nueva ejecución correcta: ${DEV_SPEC} done ${slug} ${n} --run` : "evidencia nueva."),
      head: (slug, phase, date, snap) => `Impacto: ${slug} · ${phase} — frente a la aprobación del ${date} (${snap})`,
      headFp: (slug, phase, changed) => `Impacto: ${slug} · ${phase} — solo huella: ${changed ? "modificado desde la aprobación" : "sin cambios desde la aprobación"}`,
      headNone: (slug, phase, changed) => `Impacto: ${slug} · ${phase} — sin huella registrada: ${changed ? "modificado desde la aprobación (un fichero creado después)" : "no se puede saber si cambió"}`,
      noChanges: "sin cambios desde la aprobación",
      noStructural: "editado, pero ningún criterio, sección o tarea cambió (solo texto fuera de ellos)",
      affected: "Afectado:",
      tasksLabel: "tareas",
      testsLabel: "pruebas",
      designLabel: "diseño",
      idsLabel: "IDs",
      none: "ninguno",
      change: { added: "añadido", modified: "modificado", removed: "eliminado" },
      verified: "verificada",
      nothingToVerify: "nada que verificar (sin comando _Verify:_, nada registrado)",
      staleSpec: "la spec cambió desde esta evidencia; spec_impact reabrió la tarea",
      uncovered: (list) => `nuevos, aún sin una tarea que los cite: ${list}`,
      reReview: (slug, phase, roles) => `revisa el cambio y vuelve a aprobar: /approve ${slug} ${phase}` + (roles && roles.length ? ` --role ${roles[0]} (cada rol valida el nuevo contenido: ${roles.join(", ")})` : ""),
    },
    metrics: {
      writeNeedsName: "write necesita el nombre de una función — la retrospectiva es por función (spec_metrics {name, write: true} / " + DEV_SPEC + " metrics <función> --write).",
      retroWritten: (p) => `Retrospectiva → ${p} (rellenada con las métricas — el resto te toca a ti).`,
      retroExists: (p) => `${p} ya existe — no se ha modificado (una retrospectiva nunca se sobrescribe).`,
      unknown: "desconocida",
      source: { approval: "aproximada: a partir de la primera aprobación", filesystem: "aproximada: a partir de la fecha de la carpeta" },
      phase: { classification: "clasificación", requirements: "requisitos", design: "diseño", "test-plan": "plan de pruebas", "eval-plan": "plan de evals", tests: "pruebas", tasks: "tareas", execution: "ejecución", complete: "completada", finished: "cerrada" },
      head: (slug, tracks, created, approx) => `Métricas: ${slug} [${tracks}] — creada el ${created}${approx ? ` (${approx})` : ""}`,
      leadTimes: (list) => `  tiempo desde la creación: ${list}`,
      noLeadTimes: "  tiempo desde la creación: aún no hay nada aprobado",
      execution: (d, approx) => `  ejecución: ${d} de la aprobación de las tareas al cierre${approx ? " (aproximado)" : ""}`,
      medianExecution: (d) => `  mediana del tiempo de ejecución: ${d} de la aprobación de las tareas al cierre`,
      rework: (total, n, list, forced) => `  aprobaciones: ${total} · retrabajo: ${n}${list ? ` (${list})` : ""} · forzadas: ${forced}`,
      reworkUnknown: (forced) => `  retrabajo: desconocido (aprobaciones anteriores al historial de cambios) · forzadas: ${forced}`,
      reworkPartial: (total, n, list, forced, legacy) => `  aprobaciones: ${total} · retrabajo: al menos ${n}${list ? ` (${list})` : ""} · forzadas: ${forced} — retrabajo desconocido en ${legacy} (aprobaciones anteriores al historial de cambios)`,
      changes: (n, reopened) => `  solicitudes de cambio: ${n} · tareas reabiertas: ${reopened}`,
      evidence: (rate, pass, runs) => `  evidencia: ${rate}% de ejecuciones correctas (${pass}/${runs})`,
      noRuns: "  evidencia: ninguna ejecución registrada",
      tasks: (done, total, clar) => `  tareas: ${done}/${total} · marcadores de aclaración abiertos: ${clar}`,
      // 1.45 (TRUST T1) la primera pasada — las rondas de revisión que el ledger de cada tarea marcada DECLARA (`Task N: review rounds R`)
      review: (first, tasks, rate, perTask, unstated) => `  primera pasada: ${first} de ${tasks} tarea(s) revisada(s) (${rate}%) · ${perTask} ronda(s) de corrección por tarea — como la declara el ledger del controlador${unstated ? `; ${unstated} sin declarar` : ""}`,
      noReview: (unstated) => `  primera pasada: sin datos — ${unstated ? `${unstated} tarea(s) marcada(s) con brief no declararon sus rondas de revisión` : "el ledger de ninguna tarea marcada declara sus rondas de revisión"} (\`Task N: review rounds R\` antes de marcarla)`,
      reviewTotals: (first, tasks, rate, perTask, unstated) => `  primera pasada: ${first} de ${tasks} tarea(s) revisada(s) (${rate}%) · ${perTask} ronda(s) de corrección por tarea — como la declaran los ledgers${unstated ? `; ${unstated} sin declarar` : ""}`,
      noReviewTotals: (unstated) => `  primera pasada: sin datos${unstated ? ` — ${unstated} tarea(s) marcada(s) no declararon sus rondas de revisión` : ""}`,
      // 1.45 (TRUST T3) reversiones después de un finish — leídas de git solo por la CLI
      revertsNote: "Las reversiones después de un finish se leen de git — solo la CLI: " + DEV_SPEC + " metrics",
      revertsRate: (k, n, pct, ref, atLeast) => `  reversiones en ${ref} (git): ${atLeast ? "al menos " : ""}${k} de ${n} finish(es) deshecho(s) por una reversión (${pct}%)`,
      revertsTaken: (list) => `    deshechos: ${list}`,
      finishedAgain: "terminada de nuevo",
      revertsTouchedProject: (list) => `    aún terminadas, pero una reversión después del finish cambió ficheros suyos: ${list}`,
      revertsNone: (ref) => `  reversiones después de su finish: ninguna cambió sus ficheros (${ref}, git)`,
      revertsTouched: (n, list, ref) => `  reversiones después de su finish (${ref}, git): ${list} — cambiaron ${n} de sus ficheros`,
      revertsUnread: { "no-repo": "Reversiones después de un finish: no leídas — no es un repositorio git.", git: "Reversiones después de un finish: no leídas — git no pudo leer el historial de este repositorio.",
        partial: "Reversiones después de un finish: no leídas — este es un clon parcial: leer su historial podría traer datos de la red." },
      revertsNoState: (ref) => `  reversiones en ${ref} (git): sin datos — el .state.json de ninguna función terminada está en un commit y ninguna reversión leída deshizo un finish`,
      revertsShallow: "    un clon shallow: las reversiones anteriores a su historial no se leen",
      revertsTruncated: (n) => `    ${n} fichero(s) de estado tocados por una reversión sin leer (el límite)`,
      noFeatures: (dir) => `Aún no hay funciones en ${dir}`,
      projectHead: (n) => `Métricas — ${n} función(es)`,
      row: (created, complete, rework, forced, changes, pass, tasks) => [created ? `creada ${created}` : null, `completada ${complete}`, `retrabajo ${rework}`,
        `forzadas ${forced}`, `cambios ${changes}`, `correctas ${pass}`, tasks ? `tareas ${tasks}` : null].filter(Boolean).join(" · "),
      avg: "media",
      median: "mediana",
      medianLeads: (list) => `  mediana del tiempo desde la creación: ${list}`,
      totals: (done, total, pass, runs, changes, reopened) => `  total: tareas ${done}/${total} · ${runs ? `evidencia ${pass} de ${runs} ejecución(es) correctas` : "ninguna ejecución registrada"} · solicitudes de cambio ${changes} · tareas reabiertas ${reopened}`,
      // 1.41 las lecciones (las entradas _Kind: lesson_ de decisions.md) — los códigos de la causa siguen en inglés
      lessonsLine: (total, open, by) => `  lecciones: ${total} (${open} abiertas)${by ? " — " + by : ""}`,
      lessonsUnread: (list) => `  lecciones cuya causa no es ninguno de los cinco códigos (¿una edición a mano?): ${list}`,
      lessonsTruncated: (n) => `  lecciones: ${n} carpeta(s) de funcionalidad más allá de las primeras 1000 sin leer`,
      lessonsRepeated: (cause, target, features, n) => `  repetida: ${cause} → ${target} — ${n} lecciones en ${features}`,
      // 1.42 el coste de los subagentes del plugin (el `agents` de spec_metrics del proyecto): recuentos de sus transcripciones de Claude Code, nunca un tiempo
      agentsHead: (n) => `  subagentes (los agentes del plugin, contados a partir de sus transcripciones de Claude Code — sin tiempo): ${n} ${n === 1 ? "ejecución" : "ejecuciones"}`,
      agentsRole: (role, n, turns, tin, tout, cached, partial) => `    ${role}  ${n} ${n === 1 ? "ejecución" : "ejecuciones"} · ${turns} turnos · tokens de entrada ${tin}, de salida ${tout}, leídos de caché ${cached}${partial ? ` — ${partial} ${partial === 1 ? "leída" : "leídas"} solo en parte: un mínimo` : ""}`,
      retroText: {
        title: (f) => `# Retrospectiva: ${f}`,
        intro: (date) => `> Generada por dev-spec el ${date} a partir de .state.json, .history/ y los artefactos. Los números se calculan localmente; el resto te toca a ti. Nada de esto se aplica automáticamente.`,
        metrics: "## Métricas",
        header: "| Métrica | Valor |",
        created: "Creada",
        approximate: "aproximado",
        unknown: "desconocida",
        lead: (ph) => `Tiempo hasta ${ph}`,
        execution: "Ejecución (aprobación de las tareas → cerrada)",
        rework: "Retrabajo (nuevas aprobaciones)",
        reworkUnknown: "desconocido — las aprobaciones son anteriores al historial de cambios",
        reworkPartial: (value, legacy) => `al menos ${value} — desconocido en ${legacy} (aprobaciones anteriores al historial de cambios)`,
        forced: "Aprobaciones forzadas",
        changes: "Solicitudes de cambio",
        reopened: (n) => `${n} tarea(s) reabierta(s)`,
        passRate: "Tasa de éxito de la evidencia",
        runs: (rate, pass, runs) => `${rate}% (${pass}/${runs} ejecuciones)`,
        noRuns: "ninguna ejecución registrada",
        tasks: "Tareas",
        tasksValue: (done, total) => `${done}/${total} hechas`,
        clar: "Marcadores de aclaración abiertos",
        well: "## Qué salió bien",
        hurt: "## Qué costó",
        signals: (list) => `<!-- Señales de las métricas: ${list}. -->`,
        sigRework: (ph, n) => `'${ph}' aprobada ${n} vez/veces`,
        sigForced: (n) => `${n} aprobación(es) forzada(s) con comprobaciones fallidas`,
        sigReopened: (n) => `${n} tarea(s) reabierta(s) por solicitudes de cambio`,
        sigPass: (rate) => `solo el ${rate}% de las ejecuciones de verificación pasaron`,
        sigClar: (n) => `${n} marcador(es) de aclaración aún abiertos`,
        sigLessons: (n, open) => `${n} lección(es) de las revisiones, ${open} abierta(s)`,
        // 1.41: una línea por lección bajo el título de los cambios — la causa, el target, la regla y el estado
        lessonLine: (x) => `- ${x.id} (${x.cause || "?"}${x.target ? " → " + x.target : ""}): ${x.text} — ${x.closedBy ? "cerrada por " + x.closedBy : "abierta"}`,
        amend: "## Cambios propuestos al steering o a la constitución",
        amendNote: "<!-- Para aprobación humana — nunca se aplican automáticamente. Indica el fichero (.specs/steering/constitution.md, tech.md, …), el cambio exacto y por qué. -->",
        followUps: "## Seguimiento",
        followUpsNote: "<!-- Candidatos al backlog — añade los que aceptes con spec_roadmap_edit {kind: \"backlog\"} (dev-spec backlog add \"<nombre>\" \"<nota>\"). -->",
      },
      // retro.md: the one layout (i18n.js renderRetro, linked) with this language's retroText and phase names
      retro: (m, fmt) => renderRetro(MSG.es.metrics.retroText, MSG.es.metrics.phase, m, fmt),
    },

    deepTrace: {
      kinds: {
        uncoveredEdgeCases: "casos límite (EC) sin tarea ni prueba que los cubra",
        uncoveredNfr: "requisitos no funcionales (NFR) sin tarea ni prueba que los cubra",
        uncoveredSuccessCriteria: "criterios de éxito (SC) sin prueba ni paso del quickstart que los verifique",
        phantomSecondary: "las tareas / el plan de pruebas citan IDs EC/NFR/SC desconocidos (¿erratas?)",
        untracedCriteria: "criterios con verbo modal pero sin ID propio (por línea) — ninguna tarea ni prueba puede trazarlos: numera cada uno US-<historia>.AC-<n>",
        inactiveAcs: "ACs bajo el encabezado de un track desactivado (o de un paquete de track que falta) — no se exigen ni se trazan: vuelve a activar el track, o sácalos de esa sección si son criterios del core",
        justifiedTestGaps: "ACs que el plan de pruebas solo nombra en una nota (Lagunas / Fuera de Alcance), nunca en una fila de prueba — siguen sin cobertura: añade una fila de prueba para cada uno (para cambiar o retirar el AC: /spec-change)",
        plannedNotInCode: "pruebas planificadas que ningún fichero de prueba nombra (pon el T-ID en el nombre de la prueba)",
        inCodeNotInPlan: "T-IDs en el código de prueba que ningún plan de pruebas incluye",
        unresolvedImplGlobs: "globs de _Implements:_ no resueltos del todo (el recorrido de ficheros se detuvo en su límite antes de una coincidencia — no cuentan como ausentes)",
      },
      secondaryOk: (n) => `los ${n} IDs EC/NFR/SC cubiertos`,
      testsInCodeOk: (n) => `cada T-ID planificado que una tarea hecha pone en verde aparece en un fichero de prueba (${n})`,
      testsInCodeMissing: (list) => `puestos en verde por tareas hechas, pero ningún fichero de prueba los nombra: ${list} — pon el T-ID en el nombre de una prueba (test("T-01 …"), def test_T01_…) en un fichero de prueba (una carpeta tests/, *.test.*, *_test.* …), en el fichero que indica la columna Fichero (o Archivo, en un plan más antiguo) del plan, si indica uno; una comprobación hecha fuera del código de prueba (un script de carga, un conjunto de evals) indica en su lugar su artefacto no código en la columna Fichero (load-test.md, evals/golden.json) y no se espera en un fichero de prueba`,
      truncated: "la búsqueda de ficheros de prueba se detuvo en el límite — algunos ficheros no se leyeron",
      codeSummary: (found, planned, scanned, truncated, outside) => `  pruebas en el código: ${found}/${planned} T-ID(s) planificado(s) nombrado(s) en ${scanned} fichero(s) de prueba` + (outside ? ` · comprobados fuera del código de prueba (la columna Fichero indica un artefacto que no es código): ${outside}` : "") + (truncated ? " (búsqueda truncada en el límite)" : ""),
      warningsHead: "Avisos (no bloquean):",
    },

    catalog: {
      title: (proj) => `Catálogo de specs — ${proj}`,
      autogen: "AUTO-GENERADO por dev-spec — no editar a mano. Para regenerar: spec_export {format: \"catalog\", write: true} (dev-spec catalog --write).",
      intro: "Lo que el sistema hace hoy: todos los criterios de aceptación, agrupados por función. Un criterio sustituido por una función posterior ya entregada (_Supersedes:_) aparece tachado e indica el criterio que lo sustituye; uno que una función aún en curso prevé sustituir aparece como \"por sustituir\" y sigue vigente.",
      totals: (f, acs, current, sup, pending) => `**${f} función(es) · ${acs} criterios de aceptación — ${current} vigentes${pending ? ` (${pending} por sustituir)` : ""}, ${sup} sustituido(s)**`,
      status: { active: "en curso", complete: "completada", finished: "cerrada", archived: "archivada" },
      finishedOn: (d) => `cerrada el ${d}`,
      archivedOn: (d) => `archivada el ${d}`,
      supersededBy: (list) => `sustituido por ${list}`,
      toBeSupersededBy: (list) => `se sustituirá por ${list} (aún no entregada)`,
      supersedes: (list) => `sustituye a ${list}`,
      template: "plantilla — aún sin escribir",
      noAcs: "Aún sin criterios de aceptación.",
      noFeatures: "Aún sin funciones.",
      cliWrote: (file, f, acs, sup) => `✎ generado ${file}  (${f} función(es), ${acs} criterio(s), ${sup} sustituido(s))`,
    },
    supersedes: {
      phantom: (ref, reason, by) => `_Supersedes:_ ${ref}${by ? ` (en ${by})` : ""} — ${reason}`,
      renamed: (list) => `las referencias _Supersedes:_ a ella usan ahora el nombre nuevo, en: ${list}`,
      reason: { "bad-ref": "no tiene el formato <función>/US-n.AC-m", "unknown-feature": "esa función no existe (activa o archivada)", "unknown-ac": "esa función no tiene ese criterio", self: "una función no puede sustituir un criterio propio", unterminated: "el marcador nunca se cierra — termínalo con un guion bajo: _Supersedes: <función>/US-n.AC-m_" },
    },
    restore: {
      notArchived: (slug) => `No hay nada archivado como '${slug}' (.specs/_archive/${slug}/ no existe).`,
      activeExists: (slug) => `'${slug}' ya es una función activa — renómbrala primero (${DEV_SPEC} feature rename ${slug} "<nuevo nombre>") y luego restaura la archivada.`,
      done: (slug) => `'${slug}' restaurada desde .specs/_archive/ ✓`,
      noRecord: "Se archivó antes de que el archivado registrara su entrada en la hoja de ruta — vuelve a declarar sus dependencias con spec_roadmap_edit {kind: \"depend\"}, si las tenía.",
      skipDependsOn: (d, reason) => `su dependencia '${d}' (${reason})`,
      skipDependent: (k, reason) => `'${k}', que dependía de ella (${reason})`,
      skipRecord: (field, reason) => `el campo ${field} del registro de archivado (${reason})`,
      skipped: (list) => `No restaurado: ${list}.`,
      reason: { gone: "ya no existe", archived: "también archivada — restaurarla repone el vínculo", cycle: "cerraría un ciclo de dependencias", invalid: "formato inesperado — se omite" },
      renamedRecords: (list) => `registros de archivado actualizados al nombre nuevo (restore repone sus dependencias): ${list}`,
      prunedDependents: (list) => `las dependencias de las funciones que dependían de ella salieron de la hoja de ruta: ${list} (registrado — restore las repone)`,
      prunedIncomplete: (slug, pct, list) => `'${slug}' no estaba completa (${pct}%), pero ${list} dependía(n) de ella: la hoja de ruta deja de mostrarla(s) bloqueada(s) por ella — restáurala, o vuelve a declarar la dependencia con spec_roadmap_edit {kind: "depend"}, si aún necesita(n) ese trabajo`,
    },
    drift: {
      none: "Ninguna función cerrada tiene todavía una línea base de drift — spec_finish {write: true} (" + DEV_SPEC + " finish <función> --write) registra una cuando la función está lista para cerrar.",
      clean: (f, n, d, archived) => `  ✓ ${f}${archived ? " (archivada)" : ""}: ${n} fichero(s) de implementación sin cambios desde el cierre (${d})`,
      drifted: (f, n, total, d, archived) => `  ⚠ ${f}${archived ? " (archivada)" : ""}: ${n} de ${total} fichero(s) de implementación modificado(s) desde el cierre (${d})`,
      changed: (list) => `      modificados: ${list}`,
      missing: (list) => `      ausentes: ${list}`,
      nowPresent: (list) => `      ahora presentes (ausentes en el cierre): ${list}`,
      reopened: (list) => `  · reabiertas después del cierre (hay tareas pendientes — se comprueban al volver a cerrar): ${list}`,
      unbaselined: (list) => `  · aún sin línea base de cierre: ${list}`,
      stale: (f, d, why, archived) => `  ↻ ${f}${archived ? " (archivada)" : ""}: cambió desde el cierre (${d}) — ${why}; su línea base ya no la cubre: ${archived ? `restáurala (${DEV_SPEC} feature restore ${f}), ciérrala de nuevo (${DEV_SPEC} finish ${f} --write) y vuelve a archivarla` : `ciérrala de nuevo (${DEV_SPEC} finish ${f} --write)`}`,
      staleWhy: {
        changeRequests: (list) => `solicitud de cambio ${list}`,
        approvals: (list) => `reaprobado: ${list}`,
        newFiles: (n, list) => `${n} fichero(s) de implementación fuera de la línea base: ${list}`,
      },
      hookLine: (f, n) => `  ⚠ ${f}: ${n} fichero(s) de implementación modificado(s) desde el cierre — ejecuta ${DEV_SPEC} drift ${f}`,
      baselineRecorded: (n, missing) => `Línea base de drift registrada: ${n} fichero(s) de implementación${missing ? ` (${missing} ausente(s))` : ""} — ${DEV_SPEC} drift muestra lo que cambie después de este cierre.`,
      baselineReplaced: (n, day, list) => `Sustituida la línea base del ${day}, en la que ${n} fichero(s) habían cambiado: ${list} — la nueva línea base los acepta tal como están ahora.`,
    },

    guardMode: {
      ask: (pending, stale) => "dev-spec guard: ninguna tarea aprobada cubre cambios de código ahora mismo — aprueba las tareas de una función (spec_approve) o confirma para continuar." +
        (pending ? ` Funciones con tareas pendientes de aprobación: ${pending}.` : "") +
        (stale ? ` Tareas modificadas después de su aprobación (revísalas y vuelve a aprobar la fase tasks): ${stale}.` : "") + " (El modo guardia está activado — " + DEV_SPEC + " init --guard off lo desactiva.)",
      noAnswer: (s) => (s ? `dev-spec guard: no se pudo comprobar este cambio a tiempo (sin respuesta en ${s} s)` : "dev-spec guard: no se pudo comprobar este cambio (la guardia falló)") + " — confirma para continuar, o divídelo en pasos más pequeños. (El modo guardia está activado — " + DEV_SPEC + " init --guard off lo desactiva.)",
      forced: (list) => `dev-spec guard: los cambios de código solo están cubiertos por una aprobación FORZADA de las tareas (${list}) — sus comprobaciones fallaban cuando se aprobó.`,
      on: "Modo guardia ACTIVADO — Write/Edit en ficheros de código fuera de .specs/ pide confirmación mientras ninguna función tenga tareas aprobadas sin terminar (roadmap.json meta.guard). Los ficheros de prueba se permiten mientras el plan de pruebas de una función sin terminar esté aprobado (la Fase 4 escribe las pruebas que fallan antes del gate de las tareas), y todo fichero de código mientras un spike esté en curso (su prototipo).",
      off: "Modo guardia DESACTIVADO — los cambios de código no se controlan.",
      badValue: (v) => `--guard admite on, off, scope o tests (recibido '${v}').`,
    },
    approvalGuard: {
      on: {
        ask: "Guardia de aprobaciones ASK — una aprobación hecha por un agente (spec_approve / dev-spec approve, la eliminación de una función, bajar esta guardia) te pide confirmación antes (roadmap.json meta.approvalGuard). Claude Code muestra esa solicitud también en el modo auto; solo su modo bypass de permisos puede saltársela — 'deny' se mantiene en todos los modos.",
        deny: "Guardia de aprobaciones DENY — una aprobación hecha por un agente (spec_approve / dev-spec approve, la eliminación de una función, bajar esta guardia) se rechaza: apruebas tú, en tu propio terminal o en Claude Code con el prefijo ! (roadmap.json meta.approvalGuard).",
      },
      off: "Guardia de aprobaciones DESACTIVADA — las aprobaciones que pide un agente no se controlan (roadmap.json meta.approvalGuard).",
      badValue: (v) => `--approval-guard admite off, ask o deny (recibido '${v}').`,
      ask: (list, force, level, held) => `dev-spec approval guard: el agente quiere ${list}.` + (force ? " ⚠ FORCE: se saltan las comprobaciones de la fase — un gate que falla quedaría registrado como aprobado igualmente." : "") +
        " Las aprobaciones te corresponden — permítelo solo si lo apruebas tú." + (level === "deny"
          ? " (meta.approvalGuard: deny — el guardia no puede leer este comando, así que te pregunta en lugar de rechazarlo.)" + (held ? " " + held : "")
          : (held ? " " + held : " (meta.approvalGuard: ask — " + DEV_SPEC + " init --approval-guard deny rechaza sin más las aprobaciones de los agentes.)")),
      deny: (list, command, held) => `dev-spec approval guard: rechazado — las aprobaciones son de la persona, y un agente no puede ${list}. ` +
        (command ? `Detente y pide al usuario que lo ejecute él mismo, en su propio terminal o en Claude Code con el prefijo ! (se ejecuta como el usuario, no como tu llamada de herramienta): ${command}` : "Detente y pide al usuario que haga él mismo ese cambio, en su propio editor o terminal") +
        " — y espéralo. No lo reintentes por otra vía (la herramienta MCP, la CLI, un script o una edición de los ficheros de .specs/)." + (held ? " " + held : " (meta.approvalGuard: deny.)"),
      denyUser: (list, command) => `dev-spec approval guard rechazó la petición de un agente de ${list}.` + (command ? ` Para aprobarlo tú: ${command}` : " Si lo quieres, haz tú ese cambio."),
      denyMcp: (list, command, held) => `dev-spec approval guard: rechazado — las aprobaciones son de la persona, y un agente no puede ${list}. ` +
        (command ? `Detente y pide al usuario que lo ejecute él mismo, en su propio terminal: ${command}` : "Detente y pide al usuario que haga él mismo ese cambio, en su propio editor o terminal") +
        " — y espéralo. No lo reintentes por otra vía (la herramienta MCP, la CLI, un script o una edición de los ficheros de .specs/)." + (held ? " " + held : " (meta.approvalGuard: deny.)"),
      askNoHook: (list, command, held) => `dev-spec approval guard: rechazado — las aprobaciones son de la persona, y aquí nadie puede preguntárselo: el hook de aprobación del plugin solo se ejecuta en Claude Code, y este cliente MCP no ofrece elicitation. Un agente no puede ${list} aquí. ` +
        (command ? `Detente y pide al usuario que lo ejecute él mismo, en su propio terminal: ${command}` : "Detente y pide al usuario que haga él mismo ese cambio, en su propio editor o terminal") +
        " — y espéralo. No lo reintentes por otra vía (la herramienta MCP, la CLI, un script o una edición de los ficheros de .specs/)." + (held ? " " + held : " (meta.approvalGuard: ask.)"),
      folderUnread: "(La guardia está desactivada aquí: solo pregunta porque esta llamada indica una carpeta que no pudo leer — dada por una variable o una sustitución, por ejemplo. Con la ruta completa escrita, la carpeta se lee y no se pregunta nada si su guardia está desactivada.)",
      held: (level, tracked) => `(meta.approvalGuard: ${level} — lo mantiene el registro de este repositorio, .git/.specs/roadmap.json; el .specs/roadmap.json de esta copia dice ${tracked}.)`,
      awayRaised: (held) => `${held || "(meta.approvalGuard: ask.)"} Rechazado como en deny porque el usuario activó el autopilot de dev-spec en modo ausente en esta sesión — cualquier mensaje del usuario termina el autopilot, y la guardia vuelve a preguntar.`,
      recordLowered: "Bajado también en el registro de este repositorio (.git/.specs/roadmap.json) — cada clon mantiene el suyo.",
      recordFailed: (why) => `No quedó en el registro de los guardias de este repositorio (.git/.specs/roadmap.json): ${why}. Los guardias siguen el más estricto de él y de .specs/roadmap.json — spec_doctor dice lo que tiene cada uno.`,
      recordWhy: {
        notFolder: "su .specs no es una carpeta normal (un enlace simbólico, una junction o un fichero)",
        unreadable: "su roadmap.json no es un fichero normal o no se puede leer",
        busy: "su lock siguió ocupado — ejecuta de nuevo el mismo init",
        error: (detail) => `la escritura falló (${detail})`,
        lockBusy: "su lock siguió ocupado",
        unparsed: "no se puede leer como registro de esta versión (una edición a mano, o de otra versión) — quedó como estaba; spec_doctor, ejecutado en el proyecto cuya entrada no se puede leer, indica la línea de init que lo reescribe",
        notRecord: (dir) => `${dir} contiene ficheros de un proyecto dev-spec (una carpeta steering, una función, un ROADMAP.md generado) o un roadmap.json que no es registro de los guardias — no se escribió nada encima. Si es la carpeta del registro propio de este repositorio, quita a mano lo que no pertenece allí (un roadmap.json editado a mano incluido) y ejecuta de nuevo el mismo comando; si no, revisa el fichero .git o el commondir que lleva hasta allí`,
      },
      revocationNotKept: (why, cmd) => `Esta revocación no quedó en el registro de los guardias de este repositorio (.git/.specs/roadmap.json): ${why}. Un .state.json restaurado de antes de ella traería la aprobación de vuelta — cuando el registro pueda escribirse, ejecuta ${cmd} (registra las revocaciones que tiene el .state.json).`,
      recordNotSeen: (why) => `Lo que fija el .specs/roadmap.json de este checkout no está en el registro de los guardias de este repositorio (.git/.specs/roadmap.json): ${why}. Hasta que esté, un .specs/roadmap.json restaurado de un commit antiguo puede bajar los guardias — cada lectura de dev-spec lo intenta de nuevo.`,
    },
    readOnly: {
      blockReason: (agent, changes) => `Comprobación de solo lectura de dev-spec: esta revisión es NULA (VOID) — el repositorio cambió durante la revisión: ${changes}. Un ${agent} nunca escribe, ni siquiera para deshacer un cambio. No ejecutes ni escribas nada más. Responde con exactamente dos líneas: \`VOID — el repositorio cambió durante esta revisión: ${changes}\` y \`Cause: <el comando que lo cambió, o: ninguno que yo sepa>\`.`,
      userNote: (agent, changes) => `dev-spec: el repositorio cambió mientras ${agent} revisaba (${changes}) — esa revisión es nula.`,
      controllerVoid: (agent, id, head, changes) => `Comprobación de solo lectura de dev-spec: la revisión de ${agent} (agente ${id}) es NULA (VOID) — el repositorio cambió mientras se ejecutaba: ${changes}. No uses su veredicto ni sus hallazgos. ` + (head == null
        ? `Despacha un ${agent} nuevo; si la siguiente revisión también se anula → para y pregunta al usuario.`
        : `Si su respuesta nombra el comando que escribió, deja esas rutas como estaban cuando empezó (HEAD ${head}) — una ruta que ya estaba modificada, o sin seguimiento, entonces no se restaura desde git: pregunta al usuario; si el cambio puede ser de otra persona (un editor, otra sesión), pregunta antes al usuario. Después despacha un ${agent} nuevo. Si las mismas rutas anulan también la siguiente revisión → para y pregunta al usuario.`),
      controllerUnchecked: (agent, id, why) => `Comprobación de solo lectura de dev-spec: la revisión de ${agent} (agente ${id}) NO SE COMPROBÓ (UNCHECKED) — ${why}. Puede usarse; di en el próximo checkpoint que no se comprobó.`,
      moreReviews: (n, list) => `Comprobación de solo lectura de dev-spec: ${n} revisión(es) más de esta sesión fueron nulas o no comprobadas: ${list}. Trata cada una como arriba — una revisión nula no se usa: despáchala de nuevo.`,
      why: {
        slow: (s) => `git status tardó más de ${s} s cuando empezó (core.fsmonitor / core.untrackedCache aceleran git status)`,
        noStart: "no se tomó la huella del repositorio cuando empezó",
        noRecord: "falta el registro de su inicio (borrado, o su inicio nunca se ejecutó)",
        folder: (p) => `su carpeta de registro ${p} no es una carpeta tuya (es de otro usuario, un enlace o un fichero): no se puede comprobar nada hasta que se elimine`,
        stopUnfinished: "la comprobación al final de la revisión no terminó",
        gitFailed: (code) => `git falló (${code})`,
        gone: "el árbol de trabajo donde empezó ya no existe",
      },
      change: {
        head: (a, b) => `HEAD ${a} → ${b}`,
        branch: (a, b) => `rama ${a} → ${b}`,
        changed: (p) => `${p} (cambiado)`,
        again: (p) => `${p} (cambiado de nuevo — ya estaba modificado)`,
        added: (p) => `${p} (nuevo, sin seguimiento de git)`,
        gone: (p) => `${p} (fichero sin seguimiento desaparecido)`,
        edited: (p) => `${p} (fichero sin seguimiento cambiado)`,
        clean: (p) => `${p} (ahora como en HEAD)`,
        git: (p) => `${p} (fichero propio de git)`,
        unreadable: (why) => `no se pudo leer el repositorio al final de la revisión (${why}); al inicio sí`,
        more: (n) => `y ${n} más`,
      },
    },
    afterCheck: {
      blockReason: (level, list, anyUndone) => `dev-spec comprobación tras el comando: esta llamada cambió ficheros protegidos del estado de las specs ${level === "deny" ? "que la guardia de aprobaciones (deny) solo deja cambiar al usuario" : "sin que la guardia de aprobaciones preguntara al usuario"}: ${list}. ${anyUndone ? "Lo que se pudo deshacer se ha restaurado; el cambio lo decide el usuario." : "No se deshizo nada; el cambio lo decide el usuario."} No actúes sobre ese cambio ni ejecutes nada más en ese sentido — dile al usuario qué cambió. ${level === "deny"
        ? "Nunca lo hagas de otra forma: solo el usuario puede hacerlo."
        : "Para hacer el cambio, pídeselo al usuario, que lo hace o lo aprueba cuando lo vuelvas a hacer con un comando simple que nombre el fichero (la guardia de aprobaciones le pregunta)."}`,
      userNote: (list, cmds) => `dev-spec comprobación tras el comando: una llamada cambió ficheros protegidos del estado de las specs sin tu aprobación: ${list}.` + (cmds.length ? ` Para quedarte con la versión del agente, ejecuta en una terminal (la copia se guarda hasta 24 horas después de la última comprobación de esta sesión): ${cmds.map((c) => "`" + c + "`").join(" · ")}` : ""),
      line: {
        undone: (p) => `${p} (restaurado como estaba)`,
        removed: (p) => `${p} (nuevo: eliminado)`,
        back: (p) => `${p} (borrado: restaurado — los demás ficheros de la carpeta no; git puede restaurar los que tiene bajo control)`,
        restored: (p) => `${p} (borrado: restaurado)`,
        git: (p) => `${p} (git también se movió en esta llamada: se dejó como estaba)`,
        overlap: (p) => `${p} (una llamada aprobada se ejecutó a la vez: se dejó como estaba)`,
        noCopy: (p) => `${p} (sin copia de antes de la llamada: se dejó como estaba)`,
        busy: (p) => `${p} (en uso: se dejó como estaba)`,
        again: (p) => `${p} (cambiado de nuevo desde entonces: se dejó como estaba)`,
        failed: (p) => `${p} (no se pudo volver a escribir: se dejó como estaba)`,
        late: (p) => `${p} (la comprobación se quedó sin tiempo: se dejó como estaba)`,
        link: (p) => `${p} (ahora se llega a él por un enlace simbólico: se dejó como estaba)`,
        unread: (p) => `${p} (demasiado grande o ilegible para comprobarlo: se dejó como estaba)`,
        unchecked: (p) => `${p} (la comprobación falló en este fichero: se dejó como estaba)`,
        erased: (p) => `${p} (una línea de ejecución que dev-spec escribió durante esta llamada fue quitada: se dejó como estaba)`,
        notFile: (p) => `${p} (ya no es un fichero normal — ahora una carpeta o un fichero especial: se dejó como estaba)`,
        elsewhere: (p) => `${p} (ahora hay otra carpeta donde estaba su carpeta git, con un registro distinto: se dejó como estaba)`,
        elsewhereNone: (p) => `${p} (ahora hay otra carpeta donde estaba su carpeta git, sin ningún registro: no se escribió nada allí)`,
        merged: (p) => `${p} (sus guardias volvieron a subir a lo que eran; el resto que ahora contiene se mantuvo)`,
        mergedElsewhere: (p) => `${p} (ahora hay otra carpeta donde estaba su carpeta git y un proyecto de esta llamada la lee: los guardias que tenía subieron al registro de esa carpeta, cuyas entradas se mantuvieron)`,
        unmerged: (p) => `${p} (el sistema de ficheros no dice si su carpeta git sigue siendo la misma, y el registro que hay allí, o el de antes, no se puede leer para unirlos: se dejó como estaba)`,
        raisedOnly: (p) => `${p} (el sistema de ficheros no dice si su carpeta git sigue siendo la misma, y el registro no baja ningún guardia: se dejó como estaba)`,
        shared: (p) => `${p} (ahora es el mismo fichero que otro registro de los guardias comprobado en esta llamada — una carpeta en su camino se sustituyó o se enlazó: queda para la línea de ese registro)`,
        mergeBig: (p) => `${p} (demasiado grande para que la comprobación lo una a tiempo: se dejó como estaba)`,
        heldElsewhere: (p) => `${p} (cambiado o quitado en esta llamada: comprobado en el otro proyecto de esta llamada que lo tenía)`,
        notThere: (p) => `${p} (su carpeta git ya no existe, y la carpeta que la contenía desapareció o ahora es otra: no se escribió nada allí)`,
        keptOnly: (p) => `${p} (la escritura de la comprobación no llegó a la copia que leen los guardias, y la versión del agente no se pudo restaurar: está en la copia guardada)`,
        move: (p) => `${p} (movido por dev-spec de un modo que la comprobación no sigue: se dejó como estaba)`,
        moveGone: (p) => `${p} (movido por dev-spec de un modo que la comprobación no sigue: ya no está ahí y no se restauró)`,
        record: (p) => `${p} (un registro de los guardias que apareció: se mantiene — quitarlo bajaría los guardias)`,
        leftInPlace: (p) => `${p} (se dejó como estaba)`,
        // (1.57)
        gitMoved: (p) => `${p} (su carpeta git ya no está allí: no se volvió a crear)`,
        carry: {
          raised: (to) => `; los guardias que tenía se subieron en ${to}, el registro que este proyecto lee ahora`,
          held: (to) => `; ${to}, el registro que este proyecto lee ahora, tiene los guardias que él tenía`,
          failed: (to) => `; NO se pudieron subir los guardias que tenía en ${to}, el registro que este proyecto lee ahora`,
          own: (to) => `; los guardias de este proyecto se subieron en ${to}, el registro que lee ahora — NO se pudo subir el resto de ese registro`,
          overlap: (to) => `; a la vez se ejecutó una llamada aprobada: los guardias que tenía no se subieron en ${to}, el registro que este proyecto lee ahora`,
        },
        relinked: (p, to) => `${p} (repuesto en su propia carpeta: se quitó el enlace que la llamada dejó con ese nombre, a ${to})`,
        keyNote: () => " — este proyecto ya no lee su propia entrada en ese registro de los guardias: su carpeta se movió o cambió de nombre, o su .git se movió, se quitó o se sustituyó o apunta ahora a otra carpeta git",
        leftNote: () => " — un registro de los guardias que este proyecto ya no lee: su carpeta git se movió, se quitó o se sustituyó, o su .git apunta ahora a otra",
      },
      more: (n) => `y ${n} más`,
    },
    fastCheck: {
      on: (name, cmd) => `Verificación rápida ACTIVADA (roadmap.json meta.fastCheck: ${name} — \`${cmd}\`): ejecútala sola después de cada pequeña edición y antes del _Verify:_ de una tarea — next_task y el brief de la tarea la nombran; ${DEV_SPEC} done <feature> <n> --run la ejecuta primero mientras el código haya cambiado desde su última ejecución, y una tarea de código marcada sin una ejecución limpia desde su última edición recibe una nota (nunca un rechazo). Como verificación del proyecto, spec_finish también la necesita pasando en el código final.`,
      off: "Verificación rápida DESACTIVADA (roadmap.json meta.fastCheck).",
      cleared: (name) => `Se quitó la verificación '${name}', así que la verificación rápida también queda desactivada (roadmap.json meta.fastCheck).`,
      badInput: (v) => `fastCheck acepta el nombre de una verificación del proyecto (meta.checks), o "" / off para desactivarla (recibido ${v}).`,
      badName: (name, list) => `'${name}' no es una verificación del proyecto (meta.checks: ${list || "ninguna"}) — añádela en la misma llamada: ${DEV_SPEC} init --check ${name}="<comando>" --fast-check ${name} (spec_init {checks: {"${name}": "<comando>"}, fastCheck: "${name}"}).`,
      guardianNotFast: (name) => `'${name}' ejecuta el gate de dev-guardian — un análisis de minutos, nunca una verificación rápida. Indica una verificación que responda en segundos (una comprobación de tipos, un linter).`,
      fixer: (name, cmd) => `'${name}' (\`${cmd}\`) reescribe ficheros (--fix, --write, un comando fmt / format con -w o sin una opción de comprobación): ejecutada después de cada edición, cambiaría el código — y los tests — bajo la tarea. Dale a la verificación rápida su forma que solo comprueba (--check, sin --fix ni -w).`,
      briefDod: (cmd) => `Después de cada pequeña edición, ejecuta la verificación rápida \`${cmd}\` SOLA (nunca encadenada ni con pipe — una línea \`${cmd} && …\` o \`${cmd} | …\` no es una ejecución de ella) y corrige lo que señale antes de la edición siguiente; tiene que terminar con exit 0 después de tu ÚLTIMA edición, antes del _Verify:_. En el informe: Verificación rápida \`${cmd}\`: N ejecuciones → exit <el último código>.`,
      briefDodRed: (cmd) => `La verificación rápida \`${cmd}\` tiene que seguir pasando con tu nuevo test — falla en una aserción o en "not implemented", nunca en un error de tipos o de lint: añade el stub que el test llama. Ejecútala sola después de cada edición; en el informe: Verificación rápida \`${cmd}\`: N ejecuciones → exit <el último código>.`,
      tickNote: (n, name, cmd, status, pwsh) => `Tarea ${n}: la verificación rápida ${name} (\`${cmd}\`) ${({ stale: "es anterior a la última edición de los ficheros planificados", failed: "falló en su última ejecución", missing: "nunca quedó registrada ejecutándose sola" })[status]} — ejecútala sola ahora (sin pipe, sin encadenar) y corrige lo que señale.${status === "missing" || pwsh ? " Una ejecución correcta de la herramienta PowerShell solo queda registrada con un exit code explícito: ejecútala con la herramienta Bash." : ""}`,
      label: "verificación rápida",
      skipClean: (name) => `verificación rápida ${name}: limpia desde la última edición — no se vuelve a ejecutar`,
      runFailed: (cmd, code) => `la verificación rápida \`${cmd}\` falló (exit ${code}) — corrígela antes de la próxima edición; el _Verify:_ de la tarea se ejecuta igualmente, y la tarea marcada recibe una nota.`,
      cantRun: (cmd, why) => `la verificación rápida \`${cmd}\` no dio resultado (${why}) — el _Verify:_ de la tarea se ejecuta igualmente.`,
      metrics: (name, runs, clean, rate, ticks, ticksClean) => `  verificación rápida (${name}): ${runs} ejecución(es), ${clean} limpia(s)${rate == null ? "" : ` (${rate}%)`} · ${ticksClean} de ${ticks} tarea(s) de código marcada(s) después de una ejecución limpia en el código final`,
      metricsTotals: (ticks, ticksClean) => `  verificación rápida: ${ticksClean} de ${ticks} tarea(s) de código marcada(s) después de una ejecución limpia en el código final`,
      doctorInvalid: (name, why) => `meta.fastCheck nombra '${name}', ${({ missing: "que no es una verificación del proyecto (meta.checks)", guardian: "que ejecuta el gate de dev-guardian (un análisis de minutos)", fixer: "cuyo comando reescribe ficheros (--fix, --write, un comando fmt / format con -w o sin una opción de comprobación)" })[why]} — no se ejecuta ninguna verificación rápida. Define otra: ${DEV_SPEC} init --fast-check <verificación> (u off).`,
      offer: (cmd, from, name, existing) => `Una verificación rápida después de cada pequeño cambio detecta errores de tipos y de lint en segundos: \`${cmd}\` (${from}). Tiene que pasar en la rama base — pasa a ser una verificación del proyecto que spec_finish también necesita. Propuesta, nunca activada: ${existing ? `${DEV_SPEC} init --fast-check ${name}` : `${DEV_SPEC} init --check ${name}="${cmd}" --fast-check ${name}`}.`,
    },
    friction: {
      over: (check, median, budget, n) => `▲ ${check} ${median} > ${budget} (${n} ejecuciones)`,
      within: (check, median, budget, n) => `${check} ${median} ≤ ${budget} (${n} ejecuciones)`,
      fewRuns: (check, n, need) => `${check}: ${n} ejecución(es) medida(s) correcta(s) — hacen falta ${need} para juzgar`,
      noRuns: (check) => `${check}: todavía ninguna ejecución medida`,
      unbudgeted: (check, median, n) => `${check} ${median} (${n} ejecuciones, sin presupuesto)`,
      metrics: (items) => `  fricción (steering/tech.md _Budget:_): ${items}`,
      invalid: (line, text, why, checks) => `steering/tech.md línea ${line}: ${text} — ${({ "no-check": `no nombra ninguna verificación del proyecto (meta.checks: ${checks || "ninguna"})`, duration: "su duración no se puede leer (p. ej. 90s, 2m, 1500ms; como máximo 24 h)", duplicate: "un segundo presupuesto para esa verificación — cuenta el primero" })[why]}`,
      truncated: "steering/tech.md: solo se leen sus primeros 20 marcadores _Budget:_ (y sus primeros 256 KB)",
      naItem: (check, median, n, budget) => `${check} (mediana de ${median} en sus últimas ${n} ejecuciones correctas, presupuesto ${budget})`,
      backlogNote: (median, n, budget) => `mediana de ${median} por encima del presupuesto de ${budget} (steering/tech.md, últimas ${n} ejecuciones correctas)`,
      naHint: (items, cmds) => `Fricción: ${items} — por encima del presupuesto (steering/tech.md). Antes de cerrar, propón al usuario un elemento de plataforma — ${cmds} (spec_roadmap_edit {kind: "backlog", action: "add", name, note}) — nunca una corrección dentro de esta función; o el usuario sube o elimina esa línea de presupuesto.`,
    },
    metric: {
      verdict: { within: "dentro de su tolerancia", improved: "mejor más allá de su tolerancia", regressed: "peor más allá de su tolerancia" },
      unjudged: (why) => (why.includes("unit") ? "no comparada — la unidad cambió" : `no evaluada — la línea anterior no declara ${why.map((w) => w + "=").join(" ni ")}`),
      loosened: (term, was, now) => (term === "unit" ? `cambió la unidad (${was} → ${now}) — no comparada` : `relajó ${term}= (${was} → ${now}) — evaluada con los términos del finish anterior`),
      line: (name, check, now, ref, feature, day, delta, judged) => `${name} (${check}): ${now} — ${ref} en el finish de ${feature} (${day})${delta == null ? "" : " · " + delta} · ${judged}`,
      lineNew: (name, check, now) => `${name} (${check}): ${now} — primera medición: el próximo finish compara con ella`,
      summaryHead: "## Métricas",
      flagged: (name, check, ref, now, feature, day, delta, applied, verdict) => `${name} (check ${check}): ${ref} → ${now} desde el finish de ${feature} el ${day} (` +
        [delta, verdict === "unjudged" ? (delta == null ? "no comparada" : "no evaluada") : `${({ within: "dentro de", improved: "mejor que", regressed: "más allá de" })[verdict]} su tolerancia ${applied}`].filter(Boolean).join(", ") + ")",
      finishWarn: (n, list, more, unitOnly) => (unitOnly
        ? `${n} lectura(s) METRIC cambiaron de unidad desde el último finish que las registró — no comparadas (sin conversión): ${list}${more ? ` — y ${more} más (las metrics de spec_finish)` : ""}. Díselo al usuario antes del merge: el próximo finish compara en la nueva unidad — y nunca cambies la unidad, ni relajes, inviertas o quites una línea METRIC para pasar.`
        : `${n} lectura(s) METRIC empeoraron más allá de la tolerancia que declara su línea, o relajaron sus términos, desde el último finish que las registró: ${list}${more ? ` — y ${more} más (las metrics de spec_finish)` : ""}. Cada cambio integrado desde ese finish está en el número, no solo los de esta función: díselo al usuario antes del merge — y nunca relajes, inviertas ni quites una línea METRIC para pasar.`),
      unmeasured: (names, slug) => `El design.md de ${slug} indica ${names} en Regresiones Silenciosas, pero las ejecuciones correctas de los checks del proyecto no imprimieron ninguna línea METRIC legible con ese nombre (una línea malformada, o una más allá de un límite del lector, no se lee — la nota de la ejecución dice cuál) — añade la línea al check que lo mide (references/verification.md → Metrics that regress silently), o corrige la fila.`,
      notRead: (n, last, grammar) => `${n} línea(s) METRIC no leída(s) — la forma es ${grammar}${last ? ` (la última: ${last})` : ""}`,
      dropped: (bounds) => `líneas METRIC más allá de un límite del lector no se leyeron (${bounds}): como máximo 20 nombres, 1000 líneas candidatas de como máximo 512 bytes, los últimos 64 MiB de la salida — se quedan las líneas impresas al final`,
      reportHead: "Lecturas METRIC (cada una contra el último otro finish que la registró):",
      recorded: (n) => `${n} lectura(s) METRIC registrada(s) con este finish: el finish de la próxima función compara con ellas`,
      measuredHead: "  Lecturas METRIC a lo largo de los finishes:",
      measuredLine: (name, check, first, last, n, change) => `${name} (${check}): ${first} → ${last} en ${n} finish(es) (${change})`,
    },
    reviewModels: {
      on: (list, diverse) => `Panel de revisión ACTIVADO (meta.reviewModels: ${list}${diverse ? " — diverse" : ""}): la revisión de la rama antes del merge, el converge y los críticos del gate de la revisión profunda se ejecutan también en cada modelo del panel — el panel añade modelos, nunca sustituye el de la propia revisión (el de los críticos del gate: el modelo de la sesión) —; los hallazgos de la revisión de la rama y del converge se combinan y cada uno se verifica una vez, los hallazgos combinados de los críticos del gate van al usuario (los gates no tienen verificador). El revisor de cada tarea se ejecuta en un modelo del panel distinto del del implementador, nunca por debajo del nivel de sonnet — con diverse y un implementador sonnet, cada revisión de tarea se ejecuta en opus. Cada modelo de más cuesta un despacho de revisión más por cada revisión que cubre. Claude Code solo despacha alias (opus, sonnet, haiku, fable): allí, otro nombre hace la revisión en un solo modelo.`,
      off: "Panel de revisión DESACTIVADO (meta.reviewModels): cada revisión se ejecuta en un solo modelo.",
      bad: (v) => `reviewModels admite 2–3 nombres de modelo distintos (p. ej. opus,sonnet — cada uno empieza por una letra o un dígito, luego letras, dígitos o . _ : / @ -, hasta 128 caracteres, y luego un sufijo opcional como [1m]; nunca inherit, default, diverse, off ni none), diverse, u off (recibido '${v}').`,
      ignored: (v) => `meta.reviewModels contiene ${v}, que no son 2–3 nombres de modelo distintos ni "diverse" — se ignora: cada revisión se ejecuta en un solo modelo. Configúralo con spec_init {reviewModels: ["opus", "sonnet"]} (${DEV_SPEC} init --review-models opus,sonnet), o diverse / off.`,
    },
    elicit: {
      message: (list, details) => `dev-spec: un agente pide ${list}.` + (details ? " " + details : "") + " Las aprobaciones te corresponden — marca Aprobar solo si lo apruebas tú.",
      gatePasses: "Las comprobaciones de la fase pasan.",
      forced: (ids) => `⚠ FORZADA: las comprobaciones de la fase fallan (${ids}) — quedaría registrada como aprobada igualmente.`,
      waiver: (reason, expires) => "Excepción: " + [reason ? `"${reason}"` : null, expires ? `hasta el ${expires}` : null].filter(Boolean).join(" ") + ".",
      phases: (list) => `Fases a aprobar, en orden: ${list}.`,
      removeSize: (n, rel) => `Esto borra ${rel} para siempre — ${n} fichero${n === 1 ? "" : "s"}.`,
      unprotect: (reason) => `Motivo indicado: "${reason}". Un agente podrá entonces cambiar o borrar esta prueba hasta que vuelvas a protegerla.`,
      accept: (reason) => `Motivo indicado: "${reason}". El contenido de la prueba pasa a ser el autorizado — finish deja de señalar cómo cambió hasta ahora.`,
      approveTitle: "Aprobar",
      approveDesc: "Márcalo para registrarlo; déjalo sin marcar (o rechaza) para no aprobar.",
      noteTitle: "Nota",
      noteDesc: "Opcional — se registra con la aprobación (una línea).",
      declined: (list) => `El usuario lo rechazó en el cliente MCP: no se registró nada (${list}). No lo reintentes por otra vía — pregunta al usuario qué debe cambiar.`,
      unapproved: (list) => `El usuario respondió en el cliente MCP sin marcar Aprobar: no se registró nada (${list}). No lo reintentes por otra vía — pregunta al usuario si lo aprueba.`,
      cancelled: (list) => `El usuario cerró la confirmación: no se registró nada (${list}). Pregunta al usuario antes de volver a intentarlo.`,
      timedOut: (s, list) => `Sin respuesta del usuario en ${s} s: no se registró nada (${list}). Pide al usuario que lo apruebe él mismo.`,
      failed: (why, list) => `El cliente MCP no pudo preguntar al usuario (${why}): no se registró nada (${list}). Pide al usuario que haga él mismo la aprobación.`,
      confirmed: "Confirmado por el usuario en el cliente MCP (elicitation).",
      waiting: "Esperando la respuesta del usuario en el cliente MCP…",
    },
    mergeState: {
      doctor: (n, list) => `${n} conflicto(s) de merge que el merge driver de dev-spec dejó sin resolver — ${list}. En cada uno quedó el valor de ours: elige el valor correcto en el fichero (la lista "mergeConflicts" muestra base / ours / theirs) y después borra "mergeConflicts".`,
      conflictHead: (file, n) => `dev-spec merge-state: ${file}: ${n} conflicto(s) — quedó el valor de ours en cada uno, listados en el fichero bajo "mergeConflicts":`,
      conflictLine: (p, ours, theirs, base) => `  ${p}: ours ${ours} · theirs ${theirs} · base ${base}`,
      conflictTail: "Elige cada valor en el fichero, borra \"mergeConflicts\" y haz git add.",
      absent: "(ausente)",
      parseError: (side, why) => `dev-spec merge-state: ${side} no es JSON válido (${why}) — no se combinó nada y ours quedó como estaba; combina el fichero a mano.`,
      unreadable: (file) => `no se puede leer ${file}.`,
      noGit: (dir) => `${dir} no está dentro de un repositorio git (o git no está instalado) — merge-state --install escribe la configuración git de ese repositorio.`,
      noGitUninstall: (dir) => `${dir} no está dentro de un repositorio git (o git no está instalado) — merge-state --uninstall quita la configuración git y las líneas de .gitattributes de ese repositorio; aquí no hay nada que quitar.`,
      attrsAdded: (file) => `${file}: líneas del merge driver añadidas (haz commit — todo el equipo las recibe):`,
      attrsKept: (file) => `${file}: las líneas del merge driver ya están.`,
      attrsNotFile: (file) => `${file} es un enlace o no es un fichero normal — merge-state nunca escribe a través de él (cambiaría el fichero al que apunta): sustitúyelo por un .gitattributes normal y vuelve a ejecutarlo.`,
      attrsRemoved: (file) => `${file}: líneas del merge driver eliminadas (haz commit).`,
      attrsNone: (file) => `${file}: ninguna línea del merge driver que eliminar.`,
      configSet: (key, value) => `git config ${key} = ${value}`,
      configRemoved: (key) => `git config: ${key} eliminado.`,
      configFailed: (why) => `git config falló: ${why}`,
      teamNote: `La configuración de git es de cada clon: cada persona del equipo ejecuta ${DEV_SPEC} merge-state --install una vez — y de nuevo tras cada actualización del plugin (git ejecuta el driver por la ruta de la carpeta de este plugin, que una actualización cambia; ${DEV_SPEC} merge-state --check dice si está al día). Sin ella, git usa su merge de texto.`,
      checkOk: (script) => `El merge driver del estado de la spec está instalado y ejecuta la CLI de este clon (${script}).`,
      checkNone: `El merge driver del estado de la spec no está instalado aquí y .gitattributes no lo nombra — nada que comprobar (para instalarlo: ${DEV_SPEC} merge-state --install).`,
      checkNotInstalled: (file) => `${file} nombra el merge driver dev-spec-state, pero la configuración git de este clon no lo tiene — git usa su merge de texto (un .state.json cambiado en las dos ramas entra en conflicto). Instálalo: ${DEV_SPEC} merge-state --install`,
      checkOther: (script, cli) => `git ejecuta el merge driver del estado de la spec desde ${script}, no desde la CLI de este clon (${cli}) — vuelve a ejecutar: ${DEV_SPEC} merge-state --install`,
      checkMissing: (script) => `git ejecuta el merge driver del estado de la spec desde ${script}, que ya no existe (una actualización del plugin lo mueve a otra carpeta) — git informa entonces de un conflicto y se queda solo con tu lado de .state.json / roadmap.json. Vuelve a ejecutar: ${DEV_SPEC} merge-state --install`,
      checkNoGit: (dir) => `${dir} no está dentro de un repositorio git (o git no está instalado) — no hay merge driver que comprobar.`,
      hookLine: (script, missing) => `⚠ El merge driver git del estado de la spec ejecuta ${script}, ${missing ? "que ya no existe (una actualización del plugin lo movió de carpeta)" : "que no es la CLI de este plugin"} — un merge se quedaría solo con tu lado de .state.json / roadmap.json. Vuelve a ejecutar: ${DEV_SPEC} merge-state --install`,
    },
    scopedSteering: {
      customHint: "— o un fichero de steering propio, con alcance: letras minúsculas, dígitos y '-', terminado en .md (p. ej. api-conventions.md).",
      reservedName: (file) => `'${file}' es un nombre reservado (un nombre de dispositivo de Windows o un miembro nativo de JavaScript) — elige otro nombre para el fichero de steering.`,
      customStub: (title, pattern) => `---\ninclusion: fileMatch\nfileMatchPattern: "${pattern}"\n---\n\n# ${title}\n\n` +
        "<!-- Steering con alcance. El front matter decide cuándo spec_task_brief incluye este fichero:\n" +
        "     inclusion: always    → en todos los briefs de tarea\n" +
        "     inclusion: fileMatch → solo en las tareas cuyas rutas _Implements:_ coinciden con fileMatchPattern\n" +
        "                            (glob: ** · * · ? · {a,b}; admite una lista: [\"src/api/**\", \"src/routes/**\"])\n" +
        "     inclusion: manual    → nunca automáticamente; los briefs lo listan como disponible bajo petición\n" +
        "     Sustituye el patrón de ejemplo y las líneas entre corchetes de abajo. -->\n\n" +
        "## Reglas\n- [Una regla que todo fichero que coincida con el patrón debe seguir.]\n\n## Ejemplos\n- [Un ejemplo breve — o una referencia a un fichero que muestre el patrón.]\n",
      placeholders: (list) => `aún con placeholders de la plantilla: ${list} — rellénalos con las reglas reales del proyecto (del usuario o del código)`,
      scoped: "Steering con alcance (fileMatch — coincide con los ficheros de esta tarea):",
      manual: "Disponible bajo petición (steering manual):",
    },
    designSaveCheck: {
      head: (slug, tracks) => `Verificación del diseño en design.md (${slug} [${tracks}]):`,
      clean: (tracks, constitution) => `Verificación del diseño [${tracks}]: secciones obligatorias${constitution ? " y Verificación de la Constitución" : ""} rellenadas, sin placeholders de la plantilla ✓`,
      sections: (marker, list) => `secciones ${marker}: ${list}`,
      constitution: {
        missing: "Verificación de la Constitución: falta — añade la sección y verifica cada principio de steering/constitution.md",
        unfilled: "Verificación de la Constitución: sin rellenar",
      },
      placeholders: (n, list) => `${n} placeholder(s) de la plantilla por sustituir: ${list}`,
      hint: (slug) => `Rellénalos antes de aprobar el diseño — detalles: /spec-doctor ${slug}.`,
    },
    upgrade: {
      head: (from, to, mode) => mode === "unknown" ? "dev-spec upgrade — la versión de este motor es desconocida (no hay package.json a su lado): no se sellará nada."
        : mode === "behind" ? `dev-spec upgrade — .specs/ ${from ? `en la ${from}` : "de antes de la 1.13 (sin sello de versión)"} → dev-spec ${to}`
        : mode === "pending" ? `dev-spec upgrade — .specs/ en la ${from} (este dev-spec: ${to}), pero aún hay migraciones pendientes`
        : `dev-spec upgrade — .specs/ en la ${from}: al día con este dev-spec (${to})`,
      newer: (from, to) => `.specs/ lo actualizó por última vez un dev-spec más reciente (${from}) que este (${to}) — actualiza el plugin antes de fiarte de esta auditoría.`,
      summary: (n, blocked, attention, ok, archived) => `${n} función(es) activa(s): ${blocked} bloqueada(s) · ${attention} necesita(n) atención · ${ok} ok` + (archived ? ` · ${archived} archivada(s) (no revisada(s))` : ""),
      noFeatures: "No hay funciones activas — nada que revisar.",
      group: { blocked: "⛔ Bloqueadas — el doctor falla:", attention: "▲ Necesitan atención:", ok: "✓ OK:" },
      status: { "not-started": "sin empezar", planning: "en planificación", executing: "en ejecución", complete: "completada", finished: "cerrada" },
      feature: (name, status, tracks, phase, done, total, bugfix) => `${name} — ${status} · [${tracks}] · ${phase} · ${done}/${total} tareas${bugfix ? " · bugfix" : ""}`,
      tracksInferred: "sus tracks se dedujeron de los ficheros — el apply los guarda en .state.json",
      item: {
        error: (e) => `Corrígelo primero a mano: ${e}`,
        fix: (list) => `Corrige lo que el doctor da como fallo: ${list}`,
        approve: (list, slug) => `Aprueba el/los gate(s) pendiente(s), por orden: ${list} — /approve ${slug} <fase>`,
        reReview: (list, cmds) => `Revisa lo que cambió después de su aprobación: ${list}` + (cmds ? ` — mira primero la diferencia: ${cmds}` : "") + "; después vuelve a aprobar",
        reapprove: (list) => `Vuelve a aprobar para empezar el historial de cambios (spec_impact aún no puede comparar estas): ${list}`,
        verify: (list, slug) => `Registra una ejecución correcta de las tareas marcadas que no la tienen: ${list} — ${DEV_SPEC} done ${slug} <n> --run`,
        drift: (n, slug) => `Decide sobre la deriva: ${n} fichero(s) de implementación cambiado(s) desde el cierre — ${DEV_SPEC} drift ${slug}; /spec-review ${slug} converge comprueba el código criterio a criterio`,
        stale: (slug) => `Cambió después del cierre — ciérrala de nuevo: /spec-finish ${slug}`,
        packReserved: (list, slug, since) => `Cambia el nombre de su(s) track pack(s) anterior(es) a la ${since || "1.17"} — ${list}: el nombre está reservado ahora, así que el track está inactivo (detalles: ${DEV_SPEC} doctor ${slug}, comprobación track-pack-missing)`,
        packMarkerReserved: (list, slug, since, tracks) => `Cambia el marcador de su(s) track pack(s) anterior(es) a la ${since || "1.19"} — ${list}: el marcador es ahora el de un track de serie, así que el pack está inactivo; o usa el track de serie: ${DEV_SPEC} add-track ${slug} ${tracks} (detalles: ${DEV_SPEC} doctor ${slug}, comprobación track-pack-missing)`,
        bareAcIds: (list, slug, file = "requirements.md") => `Renumera los criterios que ${file} identifica con IDs sueltos (${list}) como US-<historia>.AC-<n> — y sus referencias ${file === "change.md" ? "en los _Requirements:_ de sus tareas (también en change.md)" : "en tasks.md y test-plan.md"} — y vuelve a aprobar: desde la 1.22 un AC-n suelto no es un ID que trace_check lea, así que doctor (ears, traceability) falla y la aprobación se rechaza (detalles: ${DEV_SPEC} doctor ${slug})`,
        // un diseño de tamaño m / l aprobado antes de la 1.28 sin su Reutilización e Integración — exigida ahora en el gate del diseño
        designReuse: (slug) => `Escribir la sección Reutilización e Integración del diseño (el código existente que reutiliza o extiende y lo que es nuevo — Tipo · Qué · Dónde · Por qué) y luego volver a aprobar el diseño (/approve ${slug} design): desde la 1.28 la aprobación de un diseño de tamaño m / l la exige; la aprobación actual se mantiene hasta entonces (el doctor avisa design-reuse)`,
        critic: (files) => `Revísala con el agente spec-critic (solo lectura), fase a fase: ${files || "—"}`,
        converge: (files) => "Ejecuta la pasada de convergencia del spec-reviewer (las tareas hechas frente a sus ACs)" + (files ? `, después el agente spec-critic sobre ${files}` : ""),
        none: "No necesita revisión de la spec — todas las tareas están hechas",
        next: (rec) => `Siguiente: ${rec}`,
        warnings: (list) => `Avisos: ${list}`,
      },
      reason: { "no-fingerprint": "aprobada antes de las huellas de contenido", changed: "cambiada después de su aprobación", missing: "su fichero no existe", untracked: "una aprobación de diseño de bugfix de la 1.12 — bug.md nunca se siguió", "snapshot-missing": "el fichero de su snapshot ha desaparecido" },
      planHead: "El apply cambiaría (spec_upgrade {apply: true} · " + DEV_SPEC + " upgrade --apply) — nunca un artefacto, una aprobación ni una marca:",
      migHead: "Migraciones aplicadas — ningún artefacto editado, nada aprobado, marcado ni borrado:",
      migStamp: (from, to) => `meta.specVersion: ${from || "ninguna"} → ${to}`,
      migTracks: (list) => `tracks guardados en .state.json: ${list}`,
      migSeeded: (list) => `líneas base de aprobación guardadas: ${list}`,
      planSeed: (list) => `líneas base de aprobación a guardar en .history/ (el fichero aún coincide con su aprobación): ${list}`,
      migRecords: (n) => `${n} aprobación(es) anterior(es) registrada(s) en approvalHistory`,
      migSkipped: (list) => `sin línea base — vuelve a aprobar para empezar el historial: ${list}`,
      migGitignore: (n) => `.specs/.gitignore: ${n} línea(s) añadida(s)`,
      migErrors: (list) => `no migrado: ${list} — corrígelo y vuelve a ejecutar el upgrade (meta.specVersion se queda como está hasta entonces)`,
      nothing: "Nada que migrar — .specs/ ya está al día; no se ha cambiado nada.",
      upToDate: "Nada que migrar — la lista de arriba es lo que señalan las reglas actuales.",
      applyHint: "No se ha cambiado nada. Revisa la lista y después aplica las migraciones seguras: " + DEV_SPEC + " upgrade --apply (spec_upgrade {apply: true}).",
      reportAt: (file) => `Informe: ${file} — una lista de comprobación para ir cumpliendo (/spec-upgrade).`,
      reportKept: (file) => `${file} existe y no lo generó dev-spec — se ha dejado intacto (informe no escrito).`,
      hookLine: (from) => `⬆ .specs/ se creó con un dev-spec más antiguo (${from || "anterior a la 1.13"}) — ejecuta /spec-upgrade (${DEV_SPEC} upgrade) para revisar lo que aún no está implementado (o pide simplemente actualizar las specs)`,
      md: {
        title: (proj) => `dev-spec upgrade — ${proj}`,
        autogen: "AUTO-GENERADO por dev-spec — marca las casillas a medida que avanzas; spec_upgrade {apply: true} (dev-spec upgrade --apply) lo escribe cuando migra algo.",
        intro: (from, to) => `.specs/ actualizado de ${from || "un dev-spec anterior a la 1.13"} a ${to || "?"}. Por función: lo que señalan las reglas de la ${to || "?"}, qué hacer y qué revisión ejecutar. Trabájalo con /spec-upgrade (Claude Code) o dev-spec upgrade; vuelve a ejecutar la auditoría cuando quieras para ver el estado actual.`,
        migrations: "Migraciones",
        group: { blocked: "⛔ Bloqueadas — el doctor falla", attention: "▲ Necesitan atención", ok: "✓ OK" },
        footer: "Todo cambio pasa por los gates normales: nuevas aprobaciones con spec_approve (/approve), ediciones de la spec tras una aprobación con spec_impact (/spec-change <función> impact), trabajo de seguimiento con spec_append_tasks (/spec-review <función> converge). Nada de esto se aplica automáticamente.",
      },
    },

    // 1.43 el jardín — spec_doctor {all: true} / `dev-spec doctor --all` / /spec-garden (engine/garden.js)
    garden: {
      head: (n, archived, counts) => `Jardín — ${n} función(es) activa(s)${archived ? ` (${archived} archivada(s), sin revisar)` : ""}${counts ? ` · ${counts}` : ""}`,
      noFeatures: "Aún no hay funciones activas — solo los elementos del propio proyecto (/spec empieza una).",
      nothing: "Nada que informar — ninguna función espera un paso y las comprobaciones del proyecto pasan.",
      doFirst: "Hacer primero:",
      whyLine: (why) => `por qué: ${why}`,
      more: (n, features) => `${n} elemento(s) más sin mostrar — los avisos del doctor y los próximos pasos de: ${features} (${DEV_SPEC} doctor <función> · ${DEV_SPEC} next-action <función> nombran cada uno).`,
      guardian: "dev-guardian está instalado — /spec-garden añade a este informe su revisión local (doctor --all por sí solo no ejecuta ningún escáner).",
      report: "Un informe, nunca un gate: no se aprobó, marcó, podó ni escribió nada. Corrige cada elemento con su propio comando — cada aprobación sigue siendo tuya.",
      tier: { trust: "Confianza — el registro contradice los ficheros:", blocked: "Bloqueado — el trabajo no avanza sin una corrección:", next: "Siguiente — el próximo paso de cada función:",
        hygiene: "Higiene — no bloquea, barato ahora:", advice: "Consejo — nunca bloquea; solo se aplica con tu sí:" },
      tierShort: { trust: "confianza", blocked: "bloqueado", next: "siguiente", hygiene: "higiene", advice: "consejo" },
      why: {
        roadmap: "toda aprobación, revocación y cierre se rechaza hasta repararlo — los roles y las comprobaciones del proyecto que guarda no se pueden leer",
        state: "las aprobaciones, marcas y evidencias que guarda no se pueden leer — no se puede aprobar, marcar ni cerrar nada hasta repararlo",
        unverified: "una marca es una afirmación; sin su ejecución nada la prueba",
        changed: "la aprobación cubre un texto anterior",
        drift: "el código entregado cambió a espaldas de su spec aprobada — la pasada de convergencia dice si los criterios aún se cumplen",
        stale: "la línea base del cierre ya no describe la función",
        "dependency-open": "se apoya en una función que aún puede cambiar",
        "roadmap-cycle": "ninguna función del ciclo puede empezar primero",
        next: "el próximo paso de la función — el de spec_next_action, con su comando",
        doctor: "barato ahora, un rechazo en su gate más tarde",
        "project-check": "un ajuste del proyecto que leen todas las funciones — aquí una sola vez, y también en el doctor de cada función",
        upgrade: "las reglas actuales piden algo a las specs más antiguas — /spec-upgrade nombra cada cosa y aplica las migraciones seguras con tu sí",
        prune: "una prueba que no protege nada ralentiza cada ejecución y oculta fallos reales — qué pruebas pueden irse lo responde la pasada de poda, en las funciones que elijas",
        "steering-file": "las reglas del track no tienen casa — los briefs y las revisiones no citan nada",
        "test-value": "la regla que lee la pasada de poda",
        "code-language": "hasta que tech.md lo registre, el idioma de los comentarios y los identificadores del código queda a criterio de cada agente — registrado, todos los briefs de tarea lo citan",
        "lesson-repeated": "el mismo fallo dos veces es una guía que les falta a los agentes — escribe la regla en el steering",
        "guardian-offer": "un gate de seguridad y calidad en cada cierre — ofrecido, nunca activado",
        "fast-check-offer": "errores de tipos y de lint detectados en segundos tras cada cambio — ofrecido, nunca activado",
      },
      what: {
        roadmapFeatures: (list) => `— todas las funciones esperan por esto: ${list}`,
        dependencyOpen: (deps) => `el trabajo empezó antes de que ${deps} esté completa`,
        cycle: (path) => `ciclo de dependencias: ${path}`,
        doctor: (warn, fails) => [warn ? `el doctor avisa: ${warn}` : "", fails ? `el doctor falla: ${fails}` : ""].filter(Boolean).join("; "),
        upgrade: (features, from, to, launcher) => [features ? `specs antiguas que las reglas actuales señalan: ${features}` : "",
          to ? `.specs/ sellado ${from ? `en la ${from}` : "antes de la 1.13"} — este dev-spec: ${to}` : "", launcher ? ".specs/guardian.cjs no es el lanzador de esta versión" : ""].filter(Boolean).join("; "),
        prune: (n) => `${n} función(es) +tdd listas para la pasada de poda — se ejecuta función a función, en las que elijas (una función terminada se reabre; sus sondas ejecutan las pruebas sobre código roto a propósito: es lenta)`,
        pruneMore: (n, list) => `${n} más: ${list}`,
        steeringFile: (track, file, list) => `función(es) +${track} (${list}) y no hay steering/${file}`,
        testValue: "steering/testing-standards.md no nombra ninguna pasada de poda (/spec-review <función> prune) — su sección Valor de las Pruebas falta o se reescribió sin ella",
        codeLanguage: "ningún idioma del código registrado en .specs/steering/tech.md (`_Code language:_`)",
        renumber: (nums, slug) => `hay tareas con el mismo número ${nums}, así que una ejecución registrada para él solo llega a una de ellas — renuméralas primero (un cambio del plan: /spec ${slug} tasks), vuelve a aprobar las tareas y registra después la ejecución de cada una`,
        noRunnable: (n, slug) => `el _Verify:_ de la tarea ${n} no indica ningún comando — escribe primero su comando (un cambio del plan: /spec ${slug} tasks), o registra la ejecución que hiciste, con su propio código de salida`,
        noRunnableList: (list, slug) => `tareas marcadas cuyo _Verify:_ no indica ningún comando: ${list} — escribe primero el comando de cada una (un cambio del plan: /spec ${slug} tasks), o registra la ejecución que hiciste, con su propio código de salida`,
      },
    },

    promptsResources: {
      preamble: (agentsMd, refsDir) => `Nota para el agente: si no hay una skill dev-spec-driven disponible en esta herramienta, sigue el flujo del AGENTS.md del plugin (${agentsMd}) y usa las herramientas MCP spec-driven (spec_*, ears_validate, trace_check); los ficheros references/… citados abajo están en ${refsDir}.`,
      argDesc: (hint) => (hint ? `Argumentos (opcionales): ${hint}` : "No necesita argumentos (texto libre opcional)."),
      cliHead: (n) => `${n} prompt(s) — uno por comando del plugin; ${DEV_SPEC} prompts <nombre> [--args "…"] muestra uno:`,
      res: {
        roadmap: "La hoja de ruta del proyecto (.specs/ROADMAP.md): la fase, el progreso y las dependencias de cada función.",
        roadmapFromJson: "La hoja de ruta del proyecto, generada a partir de .specs/roadmap.json (aún sin ROADMAP.md escrito).",
        catalog: "El catálogo vivo (.specs/SPECS.md): todas las funciones y criterios de aceptación, con los sustituidos marcados.",
        steering: (file) => `Fichero de steering .specs/steering/${file} — reglas del proyecto que siguen todas las funciones.`,
        artifact: (slug, label, file) => `${label} de la función '${slug}' (.specs/${slug}/${file}).`,
        labels: {
          "classification.md": "Clasificación (tracks)", "requirements.md": "Requisitos (EARS)", "design.md": "Diseño técnico", "test-plan.md": "Plan de pruebas",
          "eval-plan.md": "Plan de evals", "load-test.md": "Plan de pruebas de carga", "tasks.md": "Tareas", "bug.md": "Informe del bug (reproducción · causa raíz · corrección)",
          "quickstart.md": "Guía rápida", "checklist.md": "Lista de comprobación", "integration-plan.md": "Plan de integración", "retro.md": "Retrospectiva",
          "spike.md": "Spike (pregunta · evidencia · decisión)", "decisions.md": "Registro de decisiones", "change.md": "Cambio (criterios · enfoque · tareas)", // 1.14 C2 · 1.21 F5
        },
        tplFeature: (list) => `Un artefacto de la spec de una función: .specs/{slug}/{artifact} — {artifact} es uno de ${list}.`,
        tplSteering: "Un fichero de steering: .specs/steering/{file} (un fichero .md).",
      },
      err: {
        badCursor: "resources/list: cursor no válido — devuelve tal cual el nextCursor de la página anterior.",
        noPromptName: "prompts/get necesita el `name` del prompt (una cadena).",
        badPromptArgs: 'prompts/get: `arguments` debe ser un objeto de cadenas, p. ej. {"args": "login"}.',
        unknownPrompt: (name, list) => `Prompt desconocido '${name}' — uno de: ${list}.`,
        noUri: "resources/read necesita el `uri` del recurso (una cadena).",
        badUri: (uri) => `URI de recurso no válido '${uri}' — se esperaba specs://roadmap, specs://catalog, specs://steering/<fichero>.md o specs://feature/<slug>/<artefacto> (sin '..', sin ruta absoluta, sin otro esquema).`,
        unknownArtifact: (a, list) => `Artefacto desconocido '${a}' — uno de: ${list}.`,
        badSteering: (file) => `Nombre de fichero de steering no válido '${file}' — un fichero .md directamente en .specs/steering/.`,
        notFound: (uri, detail) => `Recurso no encontrado: ${uri}` + (detail ? ` — ${detail}` : ""),
      },
    },

    // integración con Claude Code (status line, puente del plan mode, spec_import {text}, completion/complete).
    claudeCode: {
      statusLine: {
        head: (slug, kind) => `◆ ${slug}` + (kind === "bugfix" ? " (bugfix)" : kind === "spike" ? " (spike)" : ""),
        tasks: (done, total) => `${done}/${total} tareas`,
        unverified: (n) => `${n} sin verificar`,
        next: (step) => `siguiente: ${step}`,
        none: "◆ dev-spec · aún no hay funciones — /spec",
        steps: {
          "re-review": (s) => `revisar ${s.files.join(", ")}`,
          fill: (s) => `completar ${s.file}`,
          fix: (s) => (s.file === "bug.md" ? "escribir la causa raíz en bug.md" : s.file === ".state.json" ? "reparar .state.json (no se puede leer)" : s.file === "roadmap.json" ? "reparar roadmap.json (no se puede leer)" : `corregir el gate ${s.phase}`),
          approve: (s) => `aprobar ${s.phase}`,
          tests: () => "escribir los tests y luego aprobarlos (Fase 4)",
          tasks: () => "dividir en tareas",
          implement: (s) => `tarea ${s.task}`,
          blocked: () => "desbloquear las tareas (_Depends:_)",
          verify: (s) => (s.suite ? `ejecutar las comprobaciones del proyecto (${s.suite.join(", ")})` : `verificar la tarea ${s.task}`),
          decide: (s) => (s.outcome ? "añadir la línea _Outcome:_ a la decisión" : "escribir la decisión"),
          promote: () => "go — crear la spec de la función, archivar el spike",
          archive: () => "no-go — archivar el spike",
          pivot: () => "pivot — empezar un spike nuevo",
          finish: (s) => (s.again ? "/spec-finish de nuevo" : "/spec-finish"),
          "sign-off": (s) => (s.again ? "aprobar execution de nuevo (sign-off)" : "aprobar execution (sign-off)"),
          finished: () => "terminada",
        },
        config: {
          head: "Status line — añade esto a ~/.claude/settings.json (todos los proyectos) o al .claude/settings.local.json de un proyecto (solo en esta máquina — la ruta es de esta máquina, así que nunca en el .claude/settings.json versionado):",
          after: "Muestra una línea — la función más activa, sus tareas, las tareas sin verificar y el siguiente paso — y nada fuera de un proyecto dev-spec.",
          cacheNote: "Esta ruta es una copia con versión en la caché de plugins de Claude Code (…/plugins/cache/…): tras actualizar el plugin, vuelve a ejecutar /spec-setup statusline — la copia antigua se borra 14 días después de una actualización.",
          cacheFollows: "Este CLI es una copia con versión en la caché de plugins de Claude Code (…/plugins/cache/…): el comando busca la versión instalada más reciente del plugin en cada ejecución, así que sigue funcionando tras una actualización — no hace falta volver a ejecutar /spec-setup statusline.",
          tryIt: (cmd) => `Pruébalo: echo '{"cwd": "<tu proyecto>"}' | ${cmd}`,
        },
      },
      planBridge: {
        byText: "dev-spec: el usuario aprobó este plan. Para seguirlo como spec (criterios EARS, tareas trazadas, gates de evidencia), propón /spec-adopt import — spec_import {tool: \"plan\", text: <el markdown del plan aprobado>} (CLI: " + DEV_SPEC + " import plan - < plan.md). El fichero del plan en ~/.claude/plans está fuera del proyecto, así que pasa su texto. Para un cambio rápido, omítelo; importa solo con el OK del usuario.",
        byPath: (rel) => `dev-spec: el usuario aprobó este plan. Para seguirlo como spec (criterios EARS, tareas trazadas, gates de evidencia), propón /spec-adopt import — spec_import {tool: "plan", path: "${rel}"} (CLI: ${DEV_SPEC} import plan ${rel}). Para un cambio rápido, omítelo; importa solo con el OK del usuario.`,
      },
      importText: {
        label: "(texto)",
        note: (tool, date) => `> Importado de ${tool} (texto) el ${date}.`,
        orText: "O pasa su markdown como `text` en lugar de `path` (spec_import {tool, text}; CLI: " + DEV_SPEC + " import <tool> - < fichero.md).",
        textOnly: (tool, list) => `\`text\` importa un único documento — herramienta ${list}; '${tool}' lee una carpeta: indica su \`path\`.`,
        pathAndText: "Indica `path` o `text`, no ambos.",
        empty: (tool) => `El texto ${tool} está vacío — nada que importar.`,
      },
      completion: {
        badRequest: 'completion/complete necesita `ref` ({type: "ref/prompt", name} o {type: "ref/resource", uri}) y `argument` {name, value} (texto).',
        promptsOff: "Este servidor no sirve prompts (SPEC_MCP_PROMPTS=off) — nada que completar.",
        unknownTemplate: (uri, list) => `Plantilla de recurso desconocida '${uri}' — una de: ${list}.`,
        unknownArgument: (name, list) => `Argumento desconocido '${name}' — uno de: ${list}.`,
      },
    },

    // 1.45 el piloto automático — las claves de en.js (su comentario); `Status: BLOCKED`, `Status: NEEDS_CONTEXT`, `spec_decide`,
    // `spec_next_task` y `--autopilot` quedan en inglés.
    autopilot: {
      stopsFor: () => "Detente solo por lo que el usuario debe decidir — cada punto de subagent-execution.md → Where autonomy stops — y termina ese turno con la línea de ese punto, `Status: NEEDS_CONTEXT — <la pregunta>` o `Status: BLOCKED — <por qué>`.",
      on: (feature, tasks, away) => `dev-spec autopilot activado — ${feature}, tareas ${tasks} (hasta el próximo checkpoint)` +
        (away ? MSG.es.autopilotRun.awayPart() : "") + MSG.es.autopilotRun.tail(),
      onContext: (feature, tasks, away) => `dev-spec autopilot está ACTIVADO para ${feature} (tareas ${tasks}), por orden del propio usuario: no te detengas a preguntar si continuar — un hook de Stop te devuelve al trabajo mientras estas tareas sigan abiertas. Todos los gates siguen vigentes. ` +
        MSG.es.autopilot.stopsFor() + (away ? MSG.es.autopilotRun.awayContext() : "") +
        " Cuando estas tareas estén hechas el empuje se detiene: presenta el checkpoint.",
      refused: (why, toModel) => `dev-spec autopilot NO activado: ${why}` + (toModel ? " Díselo al usuario." : ""),
      noProject: () => "aquí no hay un proyecto dev-spec.",
      noFeature: (slug) => (slug ? `no hay una función activa llamada "${slug}".` : "indica la función: /executeTask <función> --autopilot."),
      notTasks: (feature, step) => `el siguiente paso de ${feature} es ${step} — el piloto automático solo ejecuta tareas aprobadas.`,
      awayGuard: () => `el modo ausente requiere la guardia de aprobaciones activa (ask o deny — mientras estás ausente, cada aprobación que la guardia pediría se rechaza como en deny, también un comando demasiado largo para leerlo; lo que pregunta incluso en deny — su propio plazo, una llamada que le llegó cortada, un comando cuya forma no puede seguir — sigue preguntando y espera una respuesta), para que las aprobaciones sigan siendo tuyas mientras nadie mira: ejecuta ${DEV_SPEC} init --approval-guard ask (en tu terminal, o en Claude Code con el prefijo !) y vuelve a activarlo.`,
      noPromptId: () => "este Claude Code no indica a los hooks qué prompt se está ejecutando (prompt_id), así que el piloto automático no distingue tu próximo mensaje de su propio trabajo — actualiza Claude Code.",
      noWrite: () => "su fichero de sesión no se puede escribir en la carpeta temporal del sistema.",
      off: () => "dev-spec autopilot desactivado.",
      offContext: () => "dev-spec autopilot terminado: llegó un mensaje que no esperaba (del usuario, o un informe que no seguía) — atiéndelo y pregunta al usuario como de costumbre.",
      push: (feature, step, open, note) => `dev-spec autopilot (${feature}): el siguiente paso es ${step} (spec_next_task)${open ? ` — las tareas aprobadas ${open} siguen abiertas` : ""}: continúa, no preguntes si continuar. Un mensaje del usuario mientras tanto tiene prioridad: respóndelo y termina tu turno con \`Status: NEEDS_CONTEXT — <lo que pidió>\`. ` +
        MSG.es.autopilot.stopsFor() + (note ? " " + note : ""),
      stallNote: (k, n) => `${k} de ${n} paradas sin una tarea marcada — al llegar a ${n}, el piloto automático termina.`,
      done: (feature, tasks, step) => `dev-spec autopilot terminado en ${feature}: las tareas ${tasks} están hechas — siguiente: ${step}.`,
      paused: (feature, line) => `dev-spec autopilot en pausa en ${feature} — ${line}`,
      stalled: (feature, n, step) => `dev-spec autopilot detenido en ${feature}: ${n} paradas seguidas sin una tarea marcada — siguiente: ${step}. Vuelve a activarlo con --autopilot.`,
      stopped: (feature, step) => `dev-spec autopilot detenido en ${feature}: el siguiente paso es ${step} — te toca a ti.`,
      gone: (feature) => `dev-spec autopilot detenido: ${feature} ya no es una función activa.`,
      awayDeny: () => "dev-spec autopilot (ausente): el usuario está ausente y no va a responder. Toma el camino seguro y reversible dentro de la spec aprobada y regístralo con spec_decide (qué, por qué, las alternativas) después de que vuelvan todas las revisiones. Si solo el usuario puede decidir — un punto de subagent-execution.md → Where autonomy stops —, termina en ese caso tu turno con la línea de ese punto, `Status: NEEDS_CONTEXT — <la pregunta>` o `Status: BLOCKED — <por qué>`.",
    },

    // 1.47 los modos `all` y `run` del piloto automático — las claves de en.js (su comentario); `--autopilot`, `all`, `run`, `away`,
    // `/executeTask`, `spec_next_task`, `spec_decide`, `Status: …`, la línea del ledger y CLAUDE_CODE_RETRY_WATCHDOG quedan en inglés.
    autopilotRun: {
      awayPart: () => ". Ausente: las preguntas de Claude se rechazan — toma el camino reversible y lo registra con spec_decide; las aprobaciones siguen esperándote",
      awayContext: () => " El usuario está ausente: AskUserQuestion se rechaza — toma el camino seguro y reversible dentro de la spec aprobada y regístralo con spec_decide.",
      tail: () => ". Cualquier mensaje tuyo lo termina; Esc o un error de la API terminan su empuje (Claude Code puede reanudar tras un límite de uso — eso también lo termina); las solicitudes de permiso siguen esperándote. Requiere Claude Code 2.1.163 o posterior.",
      losses: () => "no verás una historia antes de que empiece la siguiente, tus comentarios ya no llegan a las tareas posteriores y las pantallas de cada historia esperan tu propia revisión al final",
      onAll: (feature, open, away) => `dev-spec autopilot activado — ${feature}, todas las tareas (abiertas: ${open}), a través de sus checkpoints` + (away ? MSG.es.autopilotRun.awayPart() : "") +
        ". En cada checkpoint Claude escribe el resumen de la historia y sigue: " + MSG.es.autopilotRun.losses() + MSG.es.autopilotRun.tail(),
      onAllContext: (feature, open, away) => `dev-spec autopilot está ACTIVADO para ${feature} — todas las tareas (abiertas: ${open}), a través de sus checkpoints —, por orden del propio usuario: no te detengas a preguntar si continuar — un hook de Stop te devuelve al trabajo mientras sus tareas sigan abiertas. En un checkpoint escribe su resumen como dice subagent-execution.md → More autonomy (\`Checkpoint USn: summarized (autonomy) — not yet seen by the user\`) y sigue: nunca lo presentes esperando respuesta. Todos los gates siguen vigentes. ` +
        MSG.es.autopilot.stopsFor() + (away ? MSG.es.autopilotRun.awayContext() : ""),
      checkpoint: (text) => `dev-spec autopilot: llegaste al checkpoint "${text}", con todas las tareas anteriores marcadas — escribe su resumen como dice subagent-execution.md → More autonomy (\`Checkpoint USn: summarized (autonomy) — not yet seen by the user\`) y luego sigue.`,
      unread: (words) => `la línea que activa el piloto automático solo lleva la función, --autopilot y sus modos — palabras que no lee: ${words}. Escribe la línea sola.`,
      modeTwice: (word) => `--autopilot lleva cada modo una sola vez — ${word} aparece dos veces.`,
      runNamed: () => `--autopilot run no lleva función: ejecuta, en orden, las funciones del roadmap que pueden ejecutarse (${DEV_SPEC} run plan las lista). Una función llamada run se escribe antes de la flag: /executeTask run --autopilot.`,
      noRunnable: (skipped) => `ninguna función puede ejecutarse sin ti ahora — ${skipped}.`,
      noFeatures: () => "no hay ninguna función activa",
      skip: {
        step: (feature, step) => `${feature} (su siguiente paso es ${step})`,
        deps: (feature, list) => `${feature} (espera el finish y el sign-off de ${list}, con las verificaciones del proyecto en verde — te tocan a ti)`,
        branch: (feature, branch, current) => `${feature} (su rama ${branch} no es la rama activa: ${current})`,
        branchTaken: (feature, current) => `${feature} (HEAD está en ${current}, la rama de otra función)`,
        gone: (feature) => `${feature} (ya no es una función activa)`,
      },
      onRun: (count, queue, skipped, away, watchdog) => `dev-spec autopilot run activado — ${count} ${count === 1 ? "función" : "funciones"} en el orden del roadmap: ${queue}; todas las tareas de cada una, una función a la vez, con subagentes` +
        (skipped ? `; fuera: ${skipped}` : "") + (away ? MSG.es.autopilotRun.awayPart() : "") +
        ". Una función que se detiene por ti queda para ti y el run sigue con la siguiente; una que depende de otra espera el finish y el sign-off de esa — te tocan a ti (su merge no se comprueba: haz el merge de una dependencia terminada antes de un run); dos funciones seguidas sin una tarea marcada terminan el run (una función que solo vuelve a verificar tareas ya marcadas y termina como done no cuenta). En cada checkpoint Claude escribe el resumen y sigue: " +
        MSG.es.autopilotRun.losses() + (watchdog ? "" : `. CLAUDE_CODE_RETRY_WATCHDOG no está definido: un límite de uso termina el run (${DEV_SPEC} run plan muestra una línea de arranque que espera)`) +
        ". Una sesión de Claude Code que el propio Claude arranque desde una shell (claude -p) parece escrita por ti para los hooks: podría empezar un run propio" + MSG.es.autopilotRun.tail(),
      onRunContext: (queue, first, step, away, checks) => `dev-spec autopilot run está ACTIVADO, por orden del propio usuario: ${queue}, en este orden, todas las tareas de cada una, una función a la vez, con subagentes (subagent-execution.md: un brief, un implementador y una revisión por tarea). Empieza por ${first}: su siguiente paso es ${step} (spec_next_task). No te detengas a preguntar si continuar — un hook de Stop te devuelve al trabajo mientras las tareas de la función sigan abiertas, y nombra la siguiente función cuando una termina: nunca elijas tú una función, nunca empieces una que no nombre. En un checkpoint escribe su resumen como dice subagent-execution.md → More autonomy (\`Checkpoint USn: summarized (autonomy) — not yet seen by the user\`) y sigue: nunca lo presentes esperando respuesta. Todos los gates siguen vigentes. ` +
        MSG.es.autopilot.stopsFor() + " Una de esas líneas deja esa función al usuario: el run sigue con la siguiente." + (checks ? " " + MSG.es.autopilotRun.checksRule() : "") +
        (away ? MSG.es.autopilotRun.awayContext() : ""),
      checksRule: () => `Cuando todas las tareas de una función estén marcadas, ejecuta sus comprobaciones — \`${DEV_SPEC} finish <función> --run\` — antes de seguir: nunca \`--write\`, nunca le des el sign-off, nunca hagas merge.`,
      next: (prev, how, next) => `dev-spec autopilot run: ${prev} ${how} — el run sigue con ${next}.`,
      how: { done: "tiene todas las tareas marcadas (su finish, sign-off y merge esperan al usuario)", paused: "espera al usuario (su línea Status)", stopped: "se detuvo en un paso que es del usuario",
        stalled: "se atascó (paradas seguidas sin una tarea marcada)", gone: "ya no es una función activa" },
      checksFor: (prev, next) => `Antes de empezar ${next}, ejecuta las comprobaciones de ${prev}: \`${DEV_SPEC} finish ${prev} --run\` — nunca \`--write\`, nunca le des el sign-off, nunca hagas merge.`,
      endDone: () => "dev-spec autopilot run terminado",
      endNoProgress: (n) => `dev-spec autopilot run detenido: ${n} funciones seguidas terminaron sin una tarea marcada`,
      endPaused: (feature, line) => `dev-spec autopilot run detenido en ${feature} — ${line} — un agente seguía en marcha: el run termina aquí (seguir anularía su revisión)`,
      endTicked: (list) => `; con todas las tareas marcadas: ${list}`,
      endWaiting: (list) => `; esperándote: ${list}`,
      endUnreached: (list) => `; sin empezar: ${list}`,
      endWord: { paused: (f) => `${f} (en pausa)`, stopped: (f) => `${f} (un paso tuyo)`, stalled: (f) => `${f} (atascada)`, gone: (f) => `${f} (ya no activa)`,
        skipped: (f) => `${f} (no podía ejecutarse en su turno)`, prompt: (f) => `${f} (tu mensaje)` },
      reportHint: () => `. Su informe: ${DEV_SPEC} run report.`,
      offRun: () => `dev-spec autopilot run desactivado — su informe: ${DEV_SPEC} run report.`,
      // 1.60 until — `--autopilot until US-3` (una historia de la función) y `run until <feature>` (una función del roadmap). `until`,
      // US-3, las líneas y `Checkpoint USn: …` quedan en inglés.
      onUntil: (feature, stop, open, count, away) => `dev-spec autopilot activado — ${feature}, hasta ${stop}: ${count} ${count === 1 ? "tarea abierta" : "tareas abiertas"} (${open}), pasando por cada checkpoint del camino` +
        (away ? MSG.es.autopilotRun.awayPart() : "") + ". En cada checkpoint del camino Claude escribe el resumen de la historia y sigue: " + MSG.es.autopilotRun.losses() +
        `; cuando la última tarea de ${stop} esté marcada, el piloto automático termina y el trabajo espera tu revisión` + MSG.es.autopilotRun.tail(),
      onUntilContext: (feature, stop, open, away) => `dev-spec autopilot está ACTIVADO para ${feature} hasta ${stop} (abiertas: ${open}), por orden del propio usuario: no te detengas a preguntar si continuar — un hook de Stop te devuelve al trabajo mientras estas tareas sigan abiertas. En un checkpoint del camino escribe su resumen como dice subagent-execution.md → More autonomy (\`Checkpoint USn: summarized (autonomy) — not yet seen by the user\`) y sigue: nunca lo presentes ni esperes. Todos los gates siguen vigentes. ` +
        MSG.es.autopilot.stopsFor() + (away ? MSG.es.autopilotRun.awayContext() : "") + ` Cuando estas tareas estén marcadas el empuje se detiene: presenta el trabajo hasta ${stop}.`,
      doneUntil: (feature, stop, checkpoint, step) => `dev-spec autopilot terminado en ${feature}: llegó a ${stop}, con todas las tareas hasta su última marcadas` + (checkpoint ? ` — su checkpoint: "${checkpoint}"` : "") + ` — revisa ahora el trabajo; siguiente: ${step}.`,
      untilBare: () => "--autopilot until lleva dónde parar: una historia de la función (until US-3), o con run una función del roadmap (run until <feature>).",
      untilAll: () => "--autopilot all cubre todas las tareas y until para antes — elige uno de los dos.",
      untilNotStory: (word) => `until ${word}: indica la historia por su id — until US-3 (${DEV_SPEC} run plan muestra las historias de cada función).`,
      untilNoStory: (feature, stop, stories) => `${feature} no tiene ninguna tarea de ${stop} (una tarea con la etiqueta [USn], o bajo un título que la nombre)` + (stories ? `; sus historias: ${stories}` : "") + ".",
      untilPast: (feature, stop, step) => `el siguiente paso de ${feature}, ${step}, viene después de la última tarea de ${stop} — actívalo sin until, o hasta una historia posterior.`,
      untilMixed: (feature, stop, later) => `until ${stop}: en las tareas de ${feature}, una tarea de ${stop} (con la etiqueta [USn], o bajo un título que la nombre) viene después de tareas de ${later} — parar ahí también las tomaría. Muévela antes de ellas, o nombra cada historia solo en las etiquetas y los títulos de sus tareas.`,
      untilDuplicate: (feature, stop, list) => `until ${stop}: las tareas de ${feature} usan ${list} dos veces, antes y después de la última tarea de ${stop} — la parada no las distingue. Cambia primero la numeración.`,
      untilNoFeature: (word) => `run until ${word}: ninguna función activa del roadmap tiene ese nombre (${DEV_SPEC} run plan las muestra).`,
      untilNoQueued: (stop) => `ninguna función que el run tomaría tiene una tarea de ${stop} — indica la función: ${DEV_SPEC} run plan <feature> --until ${stop}.`,
      untilAmbiguous: (stop, list) => `varias funciones que el run tomaría tienen tareas de ${stop} (${list}) — indica una: ${DEV_SPEC} run plan <feature> --until ${stop}.`,
      runUntilPart: (feature, taken) => (taken ? ` Para después de ${feature}: las funciones del roadmap que vienen después quedan fuera.` : ` ${feature} no se toma ahora (arriba): el run para antes de ella, y las funciones del roadmap que vienen después quedan fuera.`),
      runUntilContext: (feature, taken) => (taken ? ` El run para después de ${feature}, como pidió el usuario.` : ` El run para antes de ${feature} (no tomada ahora), como pidió el usuario.`),
      endDoneUntil: (feature, taken) => (taken ? `dev-spec autopilot run terminado: para después de ${feature}, como se pidió` : `dev-spec autopilot run terminado: para antes de ${feature}, que nunca tomó (su siguiente paso no era trabajo de tareas cuando empezó el run), como se pidió`),
    },

    e2eHook: {
      writeArg: (tool) => `El hook e2e de dev-spec rechazó esta llamada: el \`filename\` de ${tool} escribe un fichero, y el probador e2e solo guarda sus capturas de pantalla. Llámala de nuevo sin \`filename\`.`,
      fileOutside: (file) => `El hook e2e de dev-spec rechazó esta captura de pantalla: ${file} no es un nombre de imagen, por su ruta absoluta, en una carpeta de evidencias — una carpeta cuya ruta real termina en .specs/<feature>/.execution/e2e/ (el despacho la indica). Guárdala allí como <criterion ID>.png — nunca una captura de un estado posterior: si el momento ya pasó, indícalo en la fila.`,
      noFolder: (folder) => `El hook e2e de dev-spec rechazó esta captura de pantalla: ${folder} no existe — el controlador crea la carpeta de evidencias, con su .gitignore, antes del despacho. Sigue sin la captura y nómbrala en Not walked.`,
      fileLinked: (file) => `El hook e2e de dev-spec rechazó esta captura de pantalla: ${file} es un enlace a otro fichero. Guárdala con otro nombre en la misma carpeta.`,
      offOrigin: (url) => `El hook e2e de dev-spec rechazó esta navegación: ${url} no está en esta máquina (localhost, 127.0.0.1, [::1]) ni es un origen que el controlador escribió en el fichero origin de la carpeta de evidencias. Un paso que sale del origen de la app termina ese criterio: indica adónde fue.`,
      trouble: (why) => `El hook e2e de dev-spec no pudo comprobar esta llamada (${why}) y la rechazó. Indícalo en la fila del criterio, con este motivo.`,
    },

    autopilotSchedule: {
      scheduleDeny: () => "dev-spec rechazó esta programación: contiene una línea /executeTask … --autopilot, y el piloto automático solo arranca desde una línea que escribe el usuario. Programa el trabajo sin esa línea, o pide al usuario que la escriba cuando la quiera.",
      scheduled: () => "esta sesión tiene una tarea programada (CronList la muestra), y un prompt programado no se distingue de uno que hayas escrito, así que el piloto automático no se activa mientras haya una pendiente. Cancélala (CronDelete, o Esc en un prompt vacío para un /loop) y vuelve a escribir la línea cuando haya terminado un turno — dev-spec lee la programación de la sesión al final de cada turno.",
    },

    secPrivacy: {
      sectionNames: {
        "Threat Model": "Modelo de Amenazas", "Security Requirements": "Requisitos de Seguridad", "Authentication & Authorization": "Autenticación y Autorización",
        "Secrets & Key Management": "Gestión de Secretos y Claves", "Security Testing": "Pruebas de Seguridad",
        "Personal Data Inventory": "Inventario de Datos Personales", "Lawful Basis & Purpose": "Base Jurídica y Finalidad",
        "Retention & Deletion": "Conservación y Supresión", "Data Subject Rights": "Derechos de los Interesados",
        "Processors & International Transfers": "Encargados del Tratamiento y Transferencias Internacionales", "DPIA": "EIPD",
        "Consistency Model": "Modelo de Consistencia", "Cross-system Writes": "Escrituras entre Sistemas", "Delivery & Idempotency": "Entrega e Idempotencia",
        "Concurrency": "Concurrencia", "Failure Modes": "Modos de Fallo",
        "API Contract": "Contrato de la API", "Versioning & Compatibility": "Versionado y Compatibilidad", "Error Model": "Modelo de Errores", "Pagination, Idempotency & Concurrency": "Paginación, Idempotencia y Concurrencia", "Rate Limits & Quotas": "Límites de Tasa y Cuotas",
        "Design System Usage": "Uso del Design System", "UI States": "Estados de la Interfaz", "Accessibility": "Accesibilidad", "Responsiveness & i18n": "Diseño Adaptable e i18n", "UI Performance Budget": "Presupuesto de Rendimiento de la Interfaz",
        "SLIs & SLOs": "SLIs y SLOs", "Telemetry": "Telemetría", "Alerting & Runbooks": "Alertas y Runbooks", "Rollout & Rollback": "Despliegue y Reversión", "Health & Capacity": "Salud y Capacidad",
        "Data Contracts & Schema Evolution": "Contratos de Datos y Evolución del Esquema", "Data Quality": "Calidad de los Datos",
        "Pipeline Idempotency & Backfills": "Idempotencia del Pipeline y Backfills", "Lineage & Ownership": "Linaje y Responsables", "Retention & Cost": "Retención y Coste",
        "Behaviour Baseline": "Línea Base del Comportamiento", "Differential Check": "Verificación Diferencial", "Deferred Improvements": "Mejoras Aplazadas",
      },
      allFilled: { sec: "las 5 rellenadas", privacy: "las 6 rellenadas", dist: "las 5 rellenadas", api: "las 5 rellenadas", ui: "las 5 rellenadas", obs: "las 5 rellenadas", data: "las 5 rellenadas", port: "las 3 rellenadas" },
      statusSections: { sec: (list) => `Secciones de seguridad: ${list}`, privacy: (list) => `Secciones de privacidad: ${list}`, dist: (list) => `Secciones de consistencia de datos: ${list}`, api: (list) => `Secciones del contrato de la API: ${list}`, ui: (list) => `Secciones de la interfaz: ${list}`, obs: (list) => `Secciones de operabilidad: ${list}`,
        data: (list) => `Secciones del pipeline de datos: ${list}`, port: (list) => `Secciones del port: ${list}` },
      finishChecks: {
        sec: ["+sec: SAST, auditoría de dependencias y análisis de secretos limpios en una ejecución local nueva; todas las pruebas de casos de abuso en verde.",
          "+sec: modelo de amenazas revisado contra el código final — ningún punto de entrada ni frontera de confianza nuevo sin mitigar."],
        privacy: ["+privacy: acceso/exportación y supresión verificados de extremo a extremo en los almacenes reales (encargados incluidos).",
          "+privacy: proceso de conservación programado; política de privacidad y registro de actividades de tratamiento (art. 30) actualizados; decisión sobre la EIPD registrada."],
        dist: ["+dist: pruebas de inyección de fallos en verde en una ejecución local nueva — caída entre el commit y la publicación, entrega duplicada, actualizaciones concurrentes, una dependencia caída.",
          "+dist: ninguna escritura entre sistemas del código final se salta su mitigación (outbox / inbox / saga) — ningún commit en la base de datos seguido de una publicación directa."],
        api: ["+api: pruebas de contrato y la comparación de cambios incompatibles con el contrato publicado en verde en una ejecución local nueva.",
          "+api: el fichero del contrato coincide con el comportamiento entregado — cada código de estado, código de error y cabecera documentados es lo que devuelven los handlers; lo eliminado está obsoleto con su fecha de Sunset."],
        ui: ["+ui: la comprobación automática de accesibilidad limpia y la pasada con teclado / lector de pantalla hecha en la versión final; cada estado de la matriz de estados alcanzable y mostrado.",
          "+ui: el presupuesto de rendimiento medido en la versión final (LCP ≤ 2,5 s, INP ≤ 200 ms, CLS ≤ 0,1) y la regresión visual de los estados revisada; cada estado construido, el peor caso incluido, superó la revisión visual — frente a su referencia, o en el mínimo de accesibilidad cuando no la tiene (320 px, zoom al 200 %, foco) —, o consta por qué no se hizo."],
        obs: ["+obs: una alerta saltó en un fallo escenificado y el simulacro de reversión se hizo en la versión final; los dashboards y runbooks que enlazan las alertas existen.",
          "+obs: las métricas, los logs y las trazas que indica el diseño vistos emitiéndose desde la versión final — ningún dato personal en logs ni trazas."],
        data: ["+data: las comprobaciones de calidad de datos, una reejecución de partición y un ensayo de backfill en verde en una ejecución nueva con datos de tamaño real — las mismas filas que una ejecución, las filas erróneas en cuarentena.",
          "+data: cada conjunto de datos que escribe el código final cumple su contrato (esquema, responsable, SLA de frescura) y el linaje, la retención y el particionado de design.md."],
        port: ["+port: la verificación diferencial en verde en la versión final sobre todo el corpus — cada diferencia que queda está listada en design.md con el criterio que la pide.",
          "+port: los ficheros de la línea base sin cambios desde que se marcó la tarea de la línea base (su historial git más antiguo que los cambios de portar); cada Mejora Aplazada hecha en una tarea posterior o aún listada para después."],
      },
      clarify: {
        secAccess: "Especifica qué recibe quien llama sin autenticación o sin autorización (SI … ENTONCES EL SISTEMA DEBE denegar …) y el nivel ASVS al que apunta la función.",
        secSecrets: "Especifica qué secretos / credenciales maneja la función y que ninguno llega a una respuesta o a un log (escríbelo como AC).",
        privacyRights: "Especifica los derechos de los interesados que la función debe atender (acceso, supresión, portabilidad…) como ACs, con el plazo de un mes.",
        privacyRetention: "Especifica cuánto tiempo se conserva cada categoría de datos personales y qué ocurre cuando vence ese plazo.",
        distDelivery: "Especifica la garantía de entrega (al menos una vez) y cómo un mensaje entregado dos veces se detecta y se aplica una sola vez (clave de idempotencia, inbox) — escríbelo como AC.",
        distFailure: "Especifica qué hace la función cuando cada dependencia (base de datos, broker, API externa) no está disponible o agota el tiempo de espera — como criterios SI … ENTONCES EL SISTEMA DEBE.",
      },
    },

    port: {
      verifyOk: (b, d, waiting) => `orden del port: la tarea ${b} graba la línea base, la tarea ${d} comprueba el código nuevo contra ella${waiting ? ` — ${waiting} la esperan` : ""}.`,
      verifyMissing: "+port: ninguna tarea graba la línea base y comprueba el código nuevo contra ella — el port necesita las dos, cada una con un _Verify:_ ejecutable (las tareas [PORT] de la plantilla, o tareas que citan un criterio [PORT] — references/port-patterns.md)",
      noVerify: (list) => `una tarea [PORT] sin un _Verify:_ ejecutable nunca abre la barrera: ${list}`,
      approvedAlready: "(las tareas ya están aprobadas — su próxima aprobación lo exige)",
      baselineLate: (list, b) => `antes de la línea base (tarea ${b}): ${list} — mueve la sección de la línea base al principio y, después, esas tareas bajo un título de nivel 2 propio (## …; dentro de la sección de la línea base, al quitar +port quedarían ocultas), conservando sus números — o la línea base puede grabarse a partir del código nuevo`,
      dependsEscape: (list, b) => `un _Depends:_ que nunca llega a la línea base (tarea ${b}): ${list} — una oleada puede empezarlas antes; añádele ${b}`,
      recheck: (d, list, slug) => `la verificación diferencial (tarea ${d}) no ha vuelto a pasar desde que una tarea posterior se marcó o se volvió a ejecutar (${list}) — ejecútala de nuevo sobre el código final: ${DEV_SPEC} done ${slug} ${d} --run`,
      fence: (list) => `marcadas antes de que pasara la tarea [PORT] a la que esperan (entre paréntesis): ${list} — una tarea movida, +port quitado y añadido de nuevo, o una casilla marcada a mano; compruébalas contra la línea base y la verificación diferencial`,
      verifyOrder: (d, b) => `la verificación diferencial (tarea ${d}) está antes de la línea base (tarea ${b}), así que no retiene nada — muévela después de las tareas del port`,
      naHeld: (n, a, slug, runnable, shared) => `La tarea ${n} espera a la tarea ${a} (+port — primero portar, después mejorar): la tarea ${a} está marcada pero no verificada, y solo una ejecución correcta de su _Verify:_ abre la barrera — ` +
        (shared ? `pero hay ${shared} tareas con el número ${a}, así que una ejecución registrada para la #${a} solo llega a una de ellas: renumera las tareas en .specs/${slug}/tasks.md para que cada número sea único (un cambio del plan: /spec ${slug} tasks; doctor: duplicate-tasks), vuelve a aprobar la fase tasks (/approve ${slug} tasks) y registra después la ejecución de la tarea ${a}.`
          : runnable ? `ejecútalo y regístralo: ${DEV_SPEC} done ${slug} ${a} --run.` : `aún no tiene un _Verify:_ ejecutable: escribe su comando en tasks.md (un cambio del plan, aprobado de nuevo) y después ${DEV_SPEC} done ${slug} ${a} --run.`),
      naRecheck: (d, list, slug) => `La verificación diferencial (tarea ${d}) no ha vuelto a pasar desde que una tarea posterior se marcó o se volvió a ejecutar (${list}): ejecútala primero de nuevo sobre el código final — ${DEV_SPEC} done ${slug} ${d} --run —, después las verificaciones del proyecto y /spec-finish ${slug} (la nueva ejecución es actividad de tarea: las verificaciones del proyecto ejecutadas antes tendrían que volver a ejecutarse). Tras cualquier corrección a partir de aquí (la del panel de revisión incluida), ejecútala una vez más antes de /spec-finish — una corrección en una tarea listada antes de ella no la pide.`,
      dUncited: (d) => `ninguna tarea bajo el título de la verificación diferencial cita un criterio [PORT], así que su primera tarea (tarea ${d}) se toma por la verificación — cita los criterios [PORT] en los _Requirements:_ de la tarea que hace la comparación, o una tarea anterior en esa sección abre la barrera a las mejoras`,
      naFinishCheck: (d, slug) => `+port: tras cualquier corrección a partir de aquí (la de la revisión de la rama incluida), ejecuta de nuevo la verificación diferencial (tarea ${d}) sobre el código final — ${DEV_SPEC} done ${slug} ${d} --run — antes de /spec-finish ${slug}: port-recheck solo la pide después de una tarea listada tras ella.`,
    },

    markerSyntax: {
      unreadTasks: (list) => `líneas con casilla que no son tareas: ${list} — una línea de tarea es "- [ ] N. texto" (una viñeta -, * o +, luego su número); estas nunca se marcan, ni entran en un brief, ni se verifican. Numéralas (o conviértelas en subpasos de una tarea); una línea con 4+ espacios de sangría tras una línea en blanco, fuera de una lista, es un bloque de código — quítale la sangría.`,
      doctor: (list) => `un texto con forma de marcador en una línea de tarea no da ningún marcador: ${list} — las herramientas no leen nada ahí (no se ejecuta ninguna comprobación, no se rastrea ningún fichero). Escríbelo como _Verify: <comando>_ / _Implements: <ruta>_ / _Depends: 3_ (en cursiva, con el valor dentro).`,
      suspiciousVerify: (list) => `un comando _Verify:_ parece mal escrito: ${list} — empieza por _ o * (un delimitador del marcador leído como parte de él), tiene código entre comillas invertidas dentro (dos comandos escritos como uno: da a cada uno su propio _Verify:_; una sustitución de comando se lee mejor como $(…)) o tiene una comilla sin pareja. done --run lo ejecuta tal como está escrito: corrige el marcador.`,
      expectValue: (list) => `un valor de _Expect:_ que las herramientas no conocen: ${list} — el único valor es fail (_Expect: fail_: la ejecución de la tarea debe FALLAR, una prueba escrita antes de su arreglo); cualquier otro valor deja una tarea cuya ejecución debe pasar. Escribe _Expect: fail_, o quita el marcador.`,
    },
    outsideCode: {
      doctor: (list) => `pruebas planificadas fuera del código de pruebas apuntan a un artefacto que aún es una plantilla: ${list} — rellénalo (la ejecución de carga real, el conjunto de evaluación propio de la función) antes de darlas por verificadas.`,
    },

    verifyPipe: {
      brief: (cmds) => `⚠ ${cmds.map((c) => "`" + c + "`").join(", ")} ${cmds.length > 1 ? "redirigen" : "redirige"} su salida a otro comando (pipe): el exit code de un pipeline es el de su ÚLTIMO comando, así que una comprobación que falla puede salir con 0 y pasar por verificada. Quita el pipe, o ejecútalo en bash tras \`set -o pipefail\` (cmd.exe no tiene pipefail) — el exit code que informes debe ser el de la propia comprobación.`,
      runHint: (cmd) => `⚠ \`${cmd}\` redirige su salida a otro comando (pipe): la shell solo informa del exit code del ÚLTIMO comando, así que una comprobación que falla puede registrarse como correcta — quita el pipe, o empieza con \`set -o pipefail;\` en bash (--shell bash); cmd.exe no tiene pipefail.`,
      doctor: (list) => `un comando _Verify:_ redirige su salida a otro (pipe) — una comprobación que falla puede salir con 0 (un pipeline informa del código de su ÚLTIMO comando): ${list}. Quita el pipe o usa \`set -o pipefail\` (bash).`,
      completeNote: (n, cmd) => `Tarea ${n}: el comando registrado redirige su salida a otro (\`${cmd}\`) — su exit 0 es el del ÚLTIMO comando, así que este resultado puede ocultar una comprobación que falla. Quita el pipe (o usa \`set -o pipefail\` en bash) y vuelve a ejecutarlo.`,
    },
    verifyControl: {
      doctor: (list) => `un comando contiene un carácter de control (una secuencia de escape, un retorno de carro…) — un terminal muestra un comando distinto del que se ejecuta: ${list}. Reescríbelo como texto plano; done --run / finish --run lo rechazan.`,
      run: (n, cmd) => `Tarea ${n}: su comando _Verify:_ contiene un carácter de control (${cmd}) — un terminal mostraría un comando distinto del que se ejecuta. No se ejecutó nada: reescríbelo como texto plano en tasks.md.`,
      checks: (list) => `Verificación del proyecto ${list}: su comando contiene un carácter de control — un terminal mostraría un comando distinto del que se ejecuta. No se ejecutó nada: defínela de nuevo (${DEV_SPEC} init --check nombre="cmd").`,
    },

    templates: {
      noSummary: "[por definir]",
      unknownArtifact: (a, list) => `Plantilla desconocida '${a}' — una de: ${list}, o steering/<fichero>.md.`,
      writeFailed: (rel, why) => `No se pudo escribir ${rel} (${why}).`,
      legacyFeature: ".specs/templates/ es la carpeta de una función creada antes de que existieran las plantillas del proyecto (tiene un .state.json) — sigue siendo esa función y nunca se lee como plantillas. Cámbiale el nombre (" + DEV_SPEC + " feature rename templates <nuevo-nombre>, o spec_feature rename) para usar plantillas del proyecto.",
      builtIn: "de serie",
      override: "del proyecto",
      listHead: (lang, n) => `Plantillas para funciones en '${lang}' — ${n} plantilla(s) del proyecto en .specs/templates/ (un fichero en <lang>/ prevalece sobre uno compartido):`,
      ignored: (list) => `Ignorados — no son plantillas que dev-spec conozca: ${list}`,
      initDone: (n) => `${n} plantilla(s) de serie copiada(s) en .specs/templates/ — edítalas; los nuevos scaffolds las usan a partir de ahora:`,
      initKept: (list) => `Conservadas (ya existían — nunca se sobrescriben): ${list}`,
      initNothing: "Nada copiado — todas las plantillas pedidas ya están en .specs/templates/.",
      checkNone: "No hay plantillas del proyecto que comprobar — .specs/templates/ no tiene ninguna (`" + DEV_SPEC + " templates init` copia las de serie).",
      checkHead: (n, errors, warnings) => `${n} fichero(s) de plantilla comprobado(s) — ${errors} error(es), ${warnings} aviso(s).`,
      appends: (file, list) => `${file}: el motor añade por sí mismo las secciones ${list} (la plantilla no tiene sus encabezados).`,
      problems: {
        empty: "vacío — ignorado; se usa la plantilla de serie.",
        "unknown-file": "no es una plantilla que dev-spec conozca (ver spec_templates list) — ignorado.",
        "unknown-variable": (v) => `{{${v}}} no es una variable de plantilla — se deja tal cual (conocidas: {{name}} {{slug}} {{summary}} {{tracks}} {{lang}} {{date}}).`,
        "no-placeholders": "ningún campo [entre corchetes] ni línea > **TODO** — un scaffold sin editar parecería rellenado y su gate podría aprobarse sin cambios.",
        "missing-section": (marker, section) => `falta ${marker} ${section} — la plantilla tiene otros encabezados ${marker}, así que el motor no añade ninguna sección de ese track y doctor falla en esta.`,
        "no-sentinel": (marker, section) => `${marker} ${section} no tiene línea > **TODO** — en una función nueva la sección parecería rellenada (la plantilla de serie siembra una).`,
        "constitution-missing": "sin sección Verificación de la Constitución (Constitution Check) — doctor avisa en todas las funciones creadas con ella.",
        "tradeoffs-missing": "sin sección Alternativas y Compensaciones — doctor avisa (design-tradeoffs) en todas las funciones creadas con ella.",
        "risks-missing": "sin sección Riesgos — doctor avisa (design-risks) en todas las funciones creadas con ella.",
        "reuse-missing": "sin sección Reutilización e Integración — doctor avisa (design-reuse) en todas las funciones creadas con ella.",
        "silent-missing": "sin sección Regresiones Silenciosas — una función de tamaño m / l creada con ella recibe la del built-in al final (doctor avisa design-silent-regressions hasta que se responda); añádela donde la plantilla la quiera.",
        "no-criteria": "ningún criterio de aceptación (una línea US-n.AC-m con DEBE) — nada que seguir para EARS, trace_check o el plan de pruebas.",
        "ac-duplicate": (ids) => `IDs de AC duplicados: ${ids} — doctor falla en todas las funciones creadas con ella.`,
        "phantom-ac": (ids, file) => `cita IDs de AC que ${file} no define: ${ids} — trace_check los reporta como fantasmas.`,
        "builtin-phantom": (file, ids) => `el ${file} de serie (no sustituido) cita IDs de AC que esta plantilla no define: ${ids} — sustituye también ${file}, o conserva esos IDs.`,
        "phantom-test": (ids, file) => `pone en verde IDs de prueba que ${file} no define: ${ids} — trace_check los reporta como pruebas desconocidas en todas las funciones +tdd.`,
        "builtin-phantom-test": (file, ids) => `el ${file} de serie de una función +tdd (no sustituido) pone en verde IDs de prueba que esta plantilla no define: ${ids} — sustituye también ${file}, o conserva esos IDs.`,
        "root-cause-missing": "sin sección Causa Raíz — el gate del bugfix (root-cause de doctor) fallaría en todos los bugfixes hasta añadirla.",
        "root-cause-filled": "la Causa Raíz ya parece escrita (texto, sin campo, sin línea > **TODO**) — un bugfix nuevo pasaría el gate de la causa raíz antes de conocer la causa.",
        "repro-missing": "sin sección Reproducción — doctor avisa en todos los bugfixes.",
        "repro-filled": "la Reproducción ya parece escrita — un bugfix nuevo no pediría los pasos.",
        "no-tasks": "ninguna línea de tarea (- [ ] 1. …) — un scaffold con ella no tiene nada que ejecutar.",
        "no-active-tracks": "sin encabezado 'Tracks activos' — spec_add_track no puede registrar un cambio de track en classification.md.",
        "filematch-no-pattern": "el front matter dice inclusion: fileMatch pero no indica ningún fileMatchPattern — el fichero solo se lista a petición.",
      },
    },

    trackPacks: {
      acHeading: "Criterios de Aceptación (EARS)",
      taskHeading: (marker, title) => `Historia US-1 — ${marker} ${title}`,
      todoLine: "> **TODO** — reemplazar con valores reales (eliminar esta línea cuando esté hecho).",
      defaultCriterion: (title) => `EL SISTEMA DEBE [el comportamiento de ${title} que esta función garantiza]`,
      defaultTask: (marker, title) => `[US1] Cumplir los criterios ${marker} ${title} — rellenar sus secciones de diseño, implementarlos y verificarlos`,
      rowLayer: "integración",
      rowDesc: "[comportamiento]",
      checklistItem: (n) => `${n} sección(es) obligatoria(s) de diseño rellenada(s) (sin TODO) — cada criterio verificado.`,
      steeringStub: (title, name) => `# ${title}\n\n<!-- Las normas de ${title} del equipo: todas las funciones +${name} las siguen (spec_task_brief cita este fichero). -->\n- [fill me in]\n`,
      allFilled: (marker) => `todas las secciones ${marker} rellenadas`,
      statusSections: (marker, list) => `Secciones ${marker}: ${list}`,
      missing: (list) => `track pack(s) no disponible(s): ${list} — el track queda inactivo en esta función hasta que vuelva el pack (${DEV_SPEC} tracks check).`,
      missingAbsent: (name) => `+${name} (no hay .specs/tracks/${name}/ en este proyecto)`,
      missingInvalid: (name, codes) => `+${name} (el pack no es válido: ${codes})`,
      missingReserved: (name, slug, builtIn, since) => `+${name} (un track pack anterior a la ${since || "1.17"} — '${name}' es ahora un nombre reservado${builtIn ? `, y el track +${name} de serie NO se aplica a esta función` : ""}: cambia el nombre de .specs/tracks/${name}/ (y el de su marcador, si también está reservado) y después ${DEV_SPEC} add-track ${slug} <nuevo-nombre> y ${DEV_SPEC} add-track ${slug} ${name} --remove${builtIn ? `; para usar el track de serie en su lugar: ${DEV_SPEC} add-track ${slug} ${name}` : ""})`,
      missingReservedMarker: (name, marker, track, slug, since) => `+${name} (un track pack anterior a la ${since || "1.19"} — su marcador ${marker} es ahora el del track +${track} de serie, así que el pack se ignora y sus secciones ${marker} no cuentan como las de +${track}: cambia el marcador en .specs/tracks/${name}/track.json y en los títulos ${marker} de esta función; para usar el track de serie en su lugar: ${DEV_SPEC} add-track ${slug} ${track} (se añaden sus secciones y el pack sale de esta función); para quitar el pack: ${DEV_SPEC} add-track ${slug} ${name} --remove)`,
      nameRequired: "tracks init necesita un nombre — " + DEV_SPEC + " tracks init <nombre> (spec_tracks {action: \"init\", name}).",
      unknownPack: (n, list) => `No hay track ni track pack '${n}' — los packs del proyecto: ${list}.`,
      legacyFeature: ".specs/tracks/ es la carpeta de una función creada antes de que existieran los track packs (tiene un .state.json) — sigue siendo esa función y nunca se lee como packs. Cámbiale el nombre (" + DEV_SPEC + " feature rename tracks <nuevo-nombre>, o spec_feature rename) para usar track packs.",
      writeFailed: (rel, why) => `No se pudo escribir ${rel} (${why}).`,
      builtIn: "de serie",
      sectionCount: (n) => `${n} sección(es)`,
      signalCount: (n) => `${n} señal(es)`,
      invalid: (n) => `no válido (${n} error(es)) — ignorado; ver ${DEV_SPEC} tracks check`,
      noPacks: "No hay track packs en .specs/tracks/ — `" + DEV_SPEC + " tracks init <nombre>` crea uno.",
      listHead: (builtIn, packs, valid) => `Tracks — ${builtIn} de serie, ${packs} pack(s) del proyecto en .specs/tracks/ (${valid} válido(s)):`,
      checkNone: "No hay track packs que comprobar — .specs/tracks/ no tiene ninguno (`" + DEV_SPEC + " tracks init <nombre>` crea uno).",
      checkHead: (n, valid, errors, warnings) => `${n} track pack(s) comprobado(s) — ${valid} válido(s), ${errors} error(es), ${warnings} aviso(s).`,
      initDone: (name, n) => `Track pack +${name} creado (${n} fichero(s)) — edítalos; desde ahora es un track válido:`,
      initKept: (list) => `Conservados (ya existían — nunca se sobrescriben): ${list}`,
      initNothing: (name) => `Nada escrito — todos los ficheros del pack +${name} ya existen.`,
      initNext: (name) => `Siguiente: ${DEV_SPEC} tracks check · ${DEV_SPEC} add-track <función> ${name} (spec_add_track), o indícalo al crear una función.`,
      initJson: (a) => `// Track pack +${a.name} — un track definido por el proyecto (dev-spec 1.15). Solo datos: nada de esta carpeta se ejecuta.
// Guía: references/project-tracks.md · valídalo: dev-spec tracks check (spec_tracks {action: "check"}).
{
  // = el nombre de esta carpeta: ^[a-z][a-z0-9]{1,19}$, nunca un track de serie (core tdd saas ai sec privacy dist api ui obs data port).
  "name": "${a.name}",
  // El marcador estable (distingue mayúsculas) de sus secciones de diseño, criterios y bloque de tareas: [${a.token}].
  "marker": "${a.token}",
  // Aparece en los encabezados ("#### [${a.token}] ${a.title} — Criterios de Aceptación (EARS)"); en es obligatorio, pt / pt-BR opcionales.
  "title": { "en": "${a.title}", "es": "${a.title}" },
  // Palabras clave del clasificador, comparadas como palabras enteras (con flexiones): una "strong" activa el track, dos "weak" también,
  // una "context" solo corrobora otra. Una palabra clave en MAYÚSCULAS es una sigla, comparada distinguiendo mayúsculas.
  "signals": { "strong": [], "weak": [], "context": [] },
  // Las secciones obligatorias de diseño: design.md recibe "## [${a.token}] <nombre>" + una línea > **TODO** por cada una; doctor
  // (${a.name}-sections) y la aprobación del diseño fallan hasta que todas estén rellenadas. syn: otros encabezados que cuentan (cualquier idioma).
  "sections": [
    { "name": { "en": "Standards", "es": "Normas" }, "syn": [], "guidance": { "en": "The ${a.title} standards this feature meets, and how each one is verified.", "es": "Las normas de ${a.title} que cumple esta función, y cómo se verifica cada una." } },
    { "name": { "en": "Verification", "es": "Verificación" }, "syn": [], "guidance": { "en": "Who checks it, with which tools, before the merge.", "es": "Quién la verifica, con qué herramientas, antes del merge." } }
  ],
  // Opcional: el fichero de steering que trae el track (.specs/steering/<fichero>, escrito desde steering.md cuando una función añade el track).
  "steering": "${a.name}.md"
}
`,
      initRequirements: (a) => `<!-- Track pack +${a.name}: los criterios de aceptación con que empieza cada función +${a.name} — un elemento de la lista = un criterio, en EARS.
     El motor los numera tras los criterios US-1 de la función (US-1.AC-n), bajo "#### [${a.token}] ${a.title} — Criterios de Aceptación (EARS)".
     Los huecos [entre corchetes] siguen siendo placeholders de la plantilla hasta que la función los rellene. -->
- CUANDO [disparador] EL SISTEMA DEBE [el comportamiento de ${a.title}]
- EL SISTEMA DEBE [una propiedad de ${a.title} que se cumple siempre]
`,
      initTasks: (a) => `<!-- Un elemento de la lista = una tarea del bloque "Historia US-1 — [${a.token}] ${a.title}" de la función (numerada tras su última tarea).
     {{ac1}}, {{ac2}}… = los criterios de este pack tal como la función los numera, {{acs}} = todos; {{t1}}… / {{tests}} = sus pruebas
     planificadas (+tdd — una línea que no nombre ninguna se omite). Una tarea sin _Requirements:_ recibe {{acs}}. -->
- [ ] [las decisiones de diseño de ${a.title} de esta función]
  - _Requirements: {{acs}}_
- [ ] [implementar y verificar los criterios de ${a.title}]
  - _Requirements: {{acs}}_
  - _Makes green: {{tests}}_
`,
      initTestPlan: (a) => `<!-- Una fila = una prueba planificada (funciones +tdd) — las seis celdas del plan de serie; la celda Test ID se renumera tras las del plan. -->
| Test ID | Capa | Tipo | Descripción | Cubre (IDs de AC) | Fichero |
|---------|------|------|-------------|-------------------|---------|
| T-00 | integración | example | [el comportamiento de ${a.title}, de extremo a extremo] | {{ac1}} | \`tests/integration/...\` |
| T-00 | unit | property | [la propiedad de ${a.title} siempre verdadera] | {{ac2}} | \`tests/unit/...\` |
`,
      initChecklist: (a) => `<!-- Un elemento de la lista = una línea del checklist.md de la función ("- [ ] ${a.token}: …"). -->
- todas las secciones de diseño [${a.token}] rellenadas (sin TODO) y revisadas.
- [la comprobación de ${a.title} que el equipo hace antes del merge]
`,
      initSteering: (a) => `# ${a.title}

<!-- Las normas de ${a.title} del equipo — todas las funciones +${a.name} las siguen (spec_task_brief cita este fichero). -->
- [fill me in]
`,
      // La regla que incumple un campo de track.json / por qué track.json no es JSON — el motor pasa un código (+ su límite), nunca texto
      rule: (r) => {
        const x = r && typeof r === "object" ? r : { id: r };
        return ({
          name: "= el nombre de la carpeta", marker: "^[A-Z][A-Z0-9]{1,11}$", text: `de 2 a ${x.max} caracteres, una sola línea, sin [ ] < > \``,
          line: `una sola línea, ≤ ${x.max} caracteres`, signals: "{ strong?, weak?, context? }", keywords: "[palabra clave, …]",
          sections: "[{ name, syn?, loose?, guidance? }, …] — al menos una", section: "{ name, syn?, loose?, guidance? }",
          lead: "un nombre tras su numeración / emoji / guion", texts: "[texto, …]", guidance: `una sola línea, ≤ ${x.max} caracteres, sin <!-- -->`,
        })[x.id] || String(x.id);
      },
      jsonWhy: (a) => (a.why === "comment" ? "un comentario /* nunca se cierra" : a.why === "object" ? "no es un objeto JSON"
        : a.line ? `un error de sintaxis en la línea ${a.line}` : "un error de sintaxis"),
      problems: {
        "linked-folder": "un enlace (symlink / junction) o una carpeta fuera de .specs/ — ignorado: un pack solo se lee de su propia carpeta.",
        "unknown-file": "no es un fichero de pack (track.json, requirements.md, tasks.md, test-plan.md, checklist.md, steering.md, <idioma>/) — ignorado.",
        "too-many-packs": (a) => `más de ${a.max} track packs — este se ignora.`,
        "name-invalid": (a) => `'${a.name}' no es un nombre de track (^[a-z][a-z0-9]{1,19}$ — letras minúsculas y dígitos) — el pack se ignora.`,
        "name-reserved": (a) => `'${a.name}' está reservado (un track de serie, una palabra para uno, o una palabra que usa dev-spec) — el pack se ignora.`,
        "name-mismatch": (a) => `"name": "${a.name}" no es el nombre de la carpeta '${a.folder}' — el pack se ignora.`,
        "json-missing": "no hay track.json — el pack se ignora.",
        "json-invalid": (a) => `track.json no es JSON válido (${MSG.es.trackPacks.jsonWhy(a)}) — el pack se ignora.`,
        "too-big": (a) => `${a.file} supera los ${a.max} bytes — el pack se ignora.`,
        "fragment-linked": (a) => `${a.file} no es un fichero normal dentro de .specs/ (es un enlace o una carpeta) — el pack se ignora.`,
        "field-missing": (a) => `falta "${a.field}" (${MSG.es.trackPacks.rule(a.rule)}) — el pack se ignora.`,
        "field-invalid": (a) => `"${a.field}" no es válido (${MSG.es.trackPacks.rule(a.rule)}) — el pack se ignora.`,
        "marker-invalid": (a) => `el marcador '${a.marker}' no es ^[A-Z][A-Z0-9]{1,11}$ — el pack se ignora.`,
        "marker-reserved": (a) => `el marcador [${a.marker}] es de dev-spec (un marcador de serie, una etiqueta de historia / paralela o un hueco genérico) — el pack se ignora.`,
        "marker-duplicate": (a) => `el marcador ${a.marker} ya es del pack +${a.other} — los marcadores son únicos; este pack se ignora.`,
        "signal-invalid": (a) => `signals.${a.tier}: '${a.keyword}' no es una palabra clave (letras y dígitos con espacios, - ' . intermedios — de 2 a 60 caracteres; siempre se compara como palabra literal, nunca como patrón) — el pack se ignora.`,
        "too-many": (a) => `${a.field}: más de ${a.max} — el pack se ignora.`,
        "section-duplicate": (a) => `la sección '${a.name}' tiene el nombre repetido — el pack se ignora.`,
        "section-overlap": (a) => `las secciones '${a.other}' y '${a.name}' pueden responder al mismo encabezado ('${a.heading}'): un nombre o sinónimo que empieza el de otra deja que un solo encabezado rellene las dos — renombra una; el pack se ignora.`,
        "steering-invalid": (a) => `el steering '${a.file}' no es un nombre de fichero de steering (minúsculas, dígitos y -, terminado en .md; no un nombre de dispositivo) — el pack se ignora.`,
        "steering-shared": (a) => `el steering ${a.file} también es un fichero de steering de serie — se conserva el que se escriba primero.`,
        "unknown-key": (a) => `clave desconocida "${a.key}" — ignorada.`,
        "unknown-variable": (a) => `{{${a.v}}} no es una variable de pack — se deja tal cual (conocidas: {{ac1}}… {{acs}} {{t1}}… {{tests}} {{title}} {{marker}} {{name}} {{slug}}).`,
        "fragment-empty": (a) => `${a.file} no contiene nada que el motor lea — se usa el valor de serie.`,
        "fragment-row": (a) => `una fila de ${a.file} sin las seis celdas del plan (Test ID | Capa | Tipo | Descripción | Cubre | Fichero) — el pack se ignora.`,
        "fragment-ref": (a) => a.kind === "t" && a.file !== "tasks.md" ? `${a.ref} no se puede usar en ${a.file} — solo tasks.md nombra las pruebas planificadas — el pack se ignora.`
          : `${a.ref} no nombra nada ${a.ctx ? "en las funciones " + a.ctx : "en la raíz del pack"}: ${a.from || "el valor de serie"} da ${a.n} ${a.kind === "ac" ? "criterio(s)" : "prueba(s) planificada(s)"} — el pack se ignora.`,
        "section-name-lead": (a) => `el nombre de sección '${a.name}' empieza con numeración, un emoji o un guion — se ignora al comparar encabezados: cuenta como '${a.key}'.`,
        "section-core-name": (a) => `la sección '${a.name}' tiene el nombre de un encabezado del diseño base ('${a.heading}') — solo cuenta un encabezado con el marcador del pack (o bajo uno); la sección base nunca cuenta.`,
      },
    },

    stakeholderExport: {
      autogen: "AUTO-GENERADO por dev-spec — no editar a mano. Para regenerar: spec_export (dev-spec export).",
      kicker: { feature: "Especificación de la función", bugfix: "Especificación del bugfix", change: "Especificación del cambio", project: "Especificación del proyecto" },
      projectTitle: (proj) => `${proj} — visión general de la especificación`,
      generated: (date) => `generado el ${date} a partir de las specs del proyecto (.specs/)`,
      meta: { id: "Función", kind: "Tipo", tracks: "Tracks", phase: "Fase", progress: "Progreso", status: "Estado", lang: "Idioma", overall: "Progreso global" },
      kind: { feature: "función", bugfix: "bugfix", change: "cambio (tamaño xs)" },
      progress: (done, total, pct) => `${done}/${total} tareas hechas · ${pct}%`,
      overall: (pct, complete, total, done, tasks) => `${pct}% · ${complete}/${total} funciones completas · ${done}/${tasks} tareas hechas`,
      sections: {
        contents: "Índice", summary: "Resumen", stories: "Historias de usuario y criterios de aceptación", successCriteria: "Criterios de éxito", bug: "Informe del bug",
        design: "Diseño", testPlan: "Plan de pruebas", tasks: "Tareas", decisions: "Decisiones", approvals: "Aprobaciones", clarifications: "Aclaraciones pendientes",
        roadmap: "Hoja de ruta", backlog: "Backlog", catalog: "Catálogo vivo",
      },
      cols: { task: ["#", "Tarea", "Estado", "Verificación"], approval: ["Fase", "Aprobado por", "Cuándo", "Notas"], roadmap: ["Función", "Tracks", "Fase", "Progreso", "Tareas", "Depende de"] },
      taskStatus: { done: "✅ hecha", open: "☐ pendiente" },
      verification: { verified: "verificada", nothing: "nada que verificar", open: "—", unverified: (why) => "⚠ sin verificar" + (why ? ` (${why})` : "") },
      phases: { classification: "Clasificación", requirements: "Requisitos", design: "Diseño", "test-plan": "Plan de pruebas", "eval-plan": "Plan de evals", tests: "Pruebas (Fase 4)", tasks: "Tareas", execution: "Aprobación de la ejecución" },
      forced: (ids) => `aprobado con --force (fallando: ${ids})`,
      changedSince: "modificado desde esta aprobación — por revisar de nuevo",
      planPhase: "Plan (change.md)",
      criteria: "Criterios de aceptación",
      pending: "pendiente de aprobación",
      template: "plantilla — aún sin escribir",
      supersededBy: (list) => `sustituido por ${list}`,
      toBeSupersededBy: (list) => `se sustituirá por ${list} (aún no entregada)`,
      supersedes: (list) => `sustituye ${list}`,
      blocked: (list) => `bloqueada por ${list}`,
      none: "Nada.",
      noSummary: "Aún sin resumen.",
      noStories: "Aún sin historias de usuario ni criterios de aceptación.",
      noDesign: "Aún sin diseño.",
      noTasks: "Aún sin tareas.",
      noApprovals: "Aún ninguna fase aprobada.",
      noClarifications: "Ninguna — no hay marcadores [NEEDS CLARIFICATION] pendientes.",
      noFeatures: "Aún sin funciones.",
      theme: "Tema",
      print: "Imprimir",
      wrote: (file) => `✎ generado ${file}`,
      exportsIsFeature: (dir) => `${dir} es una carpeta de función anterior a que dev-spec reservara el nombre 'exports' (contiene requirements.md / .state.json) — mueve o renombra esa carpeta a mano y vuelve a exportar.`,
      exportsLinked: (rel) => `Me niego a escribir ${rel}: .specs/exports/ o ese fichero es un enlace (simbólico, o una junction) o apunta fuera de .specs/ — sustitúyelo por una carpeta / un fichero normal y vuelve a exportar. No se escribió nada.`,
      previewHint: (n, rel) => `Una vista previa (los primeros ${n} caracteres del documento, en markdown). write: true (--write) escribe ${rel}; includeBody: true (--include-body) devuelve el documento entero.`,
    },
    rtm: {
      title: "Matriz de trazabilidad",
      projectTitle: "Trazabilidad",
      autogen: "AUTO-GENERADO por dev-spec — no editar a mano. Para regenerar: dev-spec export --csv (spec_export format csv).",
      cols: {
        feature: "Función", id: "ID", kind: "Tipo", requirement: "Requisito", status: "Estado", gaps: "Lagunas", template: "Plantilla", design: "Secciones del diseño",
        tasks: "Tareas", tests: "Pruebas", testFiles: "Ficheros de prueba", evidence: "Última evidencia", decisions: "Decisiones", supersedes: "Sustituye",
        supersededBy: "Sustituido por", approvedAt: "Requisitos aprobados", approvedBy: "Aprobado por", changed: "Modificado desde la aprobación",
      },
      projectCols: ["Función", "Requisitos", "Verificados", "Implementados", "Planeados", "Sin trazar"],
      status: { verified: "verificado", implemented: "implementado", planned: "planeado", untraced: "sin trazar" },
      gap: {
        "no-task": "ninguna tarea lo cita", "no-test": "ninguna fila del plan de pruebas lo cubre", "no-coverage": "ninguna tarea ni prueba planeada lo cubre",
        "no-coverage-sc": "ninguna fila del plan de pruebas ni línea del quickstart lo cubre",
      },
      yes: "sí", no: "no", unknown: "desconocido",
      forced: "forzada",
      task: {
        verified: (n) => `#${n} verificada`, nothing: (n) => `#${n} hecha (nada que verificar)`, open: (n) => `#${n} pendiente`,
        unverified: (n, why) => `#${n} hecha, sin verificar${why ? ` (${why})` : ""}`,
      },
      evidence: (n, cmd, code, at, commit, expectedFail) => `#${n}: ${cmd} → salida ${code}${expectedFail ? " (ejecución en rojo, fallo esperado)" : ""}${commit ? ` @${commit}` : ""}${at ? ` · ${at}` : ""}`,
      evidenceNote: (n, note, at) => `#${n}: nota — ${note}${at ? ` · ${at}` : ""}`,
      notInCode: "en ningún fichero de prueba",
      outsideCode: "se ejecuta fuera del código de prueba",
      template: "plantilla — aún sin escribir",
      supersededBy: (list) => `sustituido por ${list}`,
      toBeSupersededBy: (list) => `se sustituirá por ${list} (aún no entregada)`,
      changedSince: "modificado desde la aprobación de los requisitos",
      legend: "Una fila por ID de requisito. Tareas: ✅ verificada · ⚠ hecha, sin verificar · ☐ pendiente. Estado: verificado — todas las tareas vinculadas hechas y verificadas; implementado — hechas, no todas verificadas; planeado — trazado, con trabajo pendiente; sin trazar — una laguna de trazabilidad (indicada).",
      projectLegend: "IDs de requisito (AC / EC / NFR / SC) por función, según su estado de trazabilidad — la exportación de cada función incluye su matriz.",
      approvedLine: (at, by, forced) => `Requisitos aprobados el ${at} por ${by}${forced ? " (con --force)" : ""}.`,
      notApproved: "Requisitos aún sin aprobar.",
      planApprovedLine: (at, by, forced) => `Plan (change.md) aprobado el ${at} por ${by}${forced ? " (con --force)" : ""}.`,
      planNotApproved: "Plan (change.md) aún sin aprobar.",
      changedSincePlan: "modificado desde la aprobación del plan",
      none: "Aún sin IDs de requisito.",
      cli: {
        head: (feature, tracks, c) => `Matriz de trazabilidad — ${feature} (${tracks}): ${c.rows} requisito(s) · ${c.verified} verificado(s) · ${c.implemented} implementado(s) · ${c.planned} planeado(s) · ${c.untraced} sin trazar`,
        legend: "tareas: ✓ verificada · ▲ hecha, sin verificar · ○ pendiente",
        codeLegend: "pruebas: ✓ nombrada en un fichero de prueba · ✗ en ningún fichero de prueba · ○ se ejecuta fuera del código de prueba",
        approved: (at, by, forced) => `requisitos aprobados el ${at} por ${by}${forced ? " (forzada)" : ""}`,
        notApproved: "requisitos aún sin aprobar",
        planApproved: (at, by, forced) => `plan (change.md) aprobado el ${at} por ${by}${forced ? " (forzada)" : ""}`,
        planNotApproved: "plan (change.md) aún sin aprobar",
        notes: { template: "plantilla", superseded: (list) => `sustituido por ${list}`, changed: "modificado desde la aprobación" },
      },
    },
    // dev-spec buttons / demo / comment (1.64): la pantalla en marcha, el vídeo para el cliente, el plan en el navegador
    browser: {
      err: {
        "no-playwright": (cmd) => `Esto necesita Playwright, una sola vez en esta máquina — dev-spec no instala nada por su cuenta. Ejecuta: ${cmd} (usa el Chrome o el Edge que ya tienes), o indica una carpeta que lo tenga: --playwright <folder>.`,
        "no-browser": (e) => `No se pudo abrir ningún navegador (el Chromium de Playwright, Chrome, Edge): ${e}`,
        "bad-url": (u) => `'${u}' no es una dirección web (http:// o https://).`,
        "url-credentials": () => "La dirección contiene un usuario o una contraseña: pon el inicio de sesión en el fichero de pasos, y la contraseña con withEnv.",
        "not-local": (u) => `'${u}' no está en esta máquina. Esto es para la aplicación que corre aquí; para un sitio de pruebas tuyo que esté en línea, añade --remote.`,
        "no-file": (f) => `No se encontró ${f}.`,
        "bad-file": (f) => `${f} no es un fichero de pasos que este comando lea (JSON, como máximo 256 KB).`,
        "bad-json": (f, e) => `${f} no es JSON válido: ${e}`,
        "bad-key": (f, k) => `${f}: '${k}' falta, es desconocido o no es válido.`,
        "no-steps": (f) => `${f} no tiene pasos.`,
        "too-many-steps": (f, n) => `${f} tiene más de ${n} pasos.`,
        "bad-step": (f, n, what) => `${f}, paso ${n}: '${what}' no es válido — una acción por paso, y un objetivo como {"role": "button", "name": "Pagar"}, {"label": "E-mail"} o {"text": "Gracias"}.`,
        "missing-env": (l) => `Los pasos leen del entorno lo que no está definido: ${l}.`,
        "step-failed": (part, n, e) => `${part === "steps" ? "El paso" : "El paso de '" + part + "'"} ${n || ""} no funcionó: ${e}`,
        "secret-visible": (n) => `El paso ${n} pone una contraseña (un valor de withEnv) en la pantalla: se leería en el vídeo, así que no se guardó nada. Inicia sesión en "login" (no se graba).`,
        "no-answer": (u, e) => `${u} no respondió: ${e}`,
        "out-taken": (f) => `${f} ya está ahí y no es una grabación de dev-spec, así que no se grabó nada. Elige otra carpeta con --out.`,
        "busy": (f) => `${f} está abierto en otro programa. Ciérralo y ejecuta el comando otra vez: la grabación que había quedó como estaba.`,
        "no-fence": () => "El navegador no pasó por el proxy de dev-spec, así que nada garantizaba qué sale de la página. No se pulsó ningún botón.",
        "no-recorder": (cmd) => `Falta el grabador de Playwright. Ejecuta una vez: ${cmd}`,
        "bad-out": (d) => `${d} no es una carpeta en la que se pueda escribir.`,
      },
      onScreen: (l) => `En la pantalla hay: ${l}`,
      picture: (f) => `Imagen: ${f}`,
    },
    buttons: {
      heading: (title, n, ms) => `${title} — ${n} control(es) pulsado(s), uno a uno, en ${ms} s`,
      suspects: (n) => `Por mirar (${n}):`,
      noSuspects: "Ningún control se queda sin efecto, falla o se anula a sí mismo.",
      rest: "Los demás — ¿cada uno hace lo que dice su nombre?",
      none: "No se encontró ningún botón ni enlace en esta pantalla.",
      status: { nothing: "no hace nada", undone: "se anula a sí mismo", error: "falla", covered: "no se puede pulsar", lost: "apareció y desapareció", works: "funciona", disabled: "desactivado", outside: "no abierto", "not-reached": "no pulsado: se acabó el tiempo" },
      effect: {
        goes: (u, t) => `abre ${u}${t ? ` ("${t}")` : ""}`, answers: (u, s) => `${u} respondió ${s}`, leaves: (u) => `sale de la aplicación: ${u}`, notOpened: (u) => `va a ${u} (no abierto: la dirección parece una acción)`,
        sends: (m, u, really) => `${really ? "envió" : "enviaría"} ${m} ${u}${really ? "" : " (cortado: no salió nada)"}`, tab: (u) => `abre otra pestaña: ${u}`, shows: (l) => `muestra "${l.join("\", \"")}"`, hides: (l) => `oculta "${l.join("\", \"")}"`,
        changes: () => "cambia la página", look: () => "cambia el aspecto de la página", own: () => "cambia su propio estado", ownLook: () => "solo cambió su propio aspecto", needs: (l) => `pide rellenar: ${l.join(", ") || "un campo"}`, copies: () => "copia al portapapeles", prints: () => "imprime",
        focus: (w) => `pone el cursor en ${w}`, jumps: (w) => `salta a ${w}`, scrolls: () => "desplaza la página", asks: (t) => `pregunta "${t}" (respondido no)`, says: (t) => `dice "${t}"`, downloads: () => "descarga un fichero", live: () => "envía un mensaje en tiempo real", full: () => "ocupa toda la pantalla", plays: () => "reproduce o pausa un vídeo o un sonido", stirs: () => "solo cambió lo que ya cambia solo", toTop: () => "solo va al principio de la página",
        reads: (u, stirred) => `lee ${u}${stirred ? "" : ", y nada cambia en la pantalla"}`, counts: (h) => `solo avisa a ${h}`, log: (t) => `error en la consola: ${t}`, throws: (t) => `error en la página: ${t}`, flashed: (l) => `"${l.join("\", \"")}" aparece y desaparece`, coveredBy: (t) => `${t} está encima`, cantPress: (t) => t,
      },
      frames: (n) => `${n} marco(s) incrustado(s) (iframe) no se recorrieron.`,
      truncated: (n) => `Quedaron ${n} control(es) sin pulsar: --max <n>`,
      cut: "Lo que un botón enviaría se cortó antes de salir: no se pidió, borró ni envió nada. Con datos desechables, --allow-writes lo deja pasar.",
      pictures: (d) => `Imágenes: ${d}`,
    },
    demo: {
      step: (n, all, say) => `  ${n}/${all}${say ? `  ${say}` : ""}`,
      wrote: (d, s, n) => `✎ ${d} — ${s} s de vídeo, ${n} imagen(es)`,
      send: (f) => `Para enviar: ${f} (un solo fichero, se abre en cualquier navegador)`,
      noMp4: "ffmpeg no está en esta máquina: el vídeo es un WebM, que algunos iPhone no reproducen. Con ffmpeg instalado, el mismo comando hace un MP4.",
      kept: "Se conservó la última grabación buena.",
    },
    testReview: {
      step: {
        copying: () => "Copiando el proyecto (el tuyo solo se lee)…",
        clean: () => "Ejecutando los tests tal como están…",
        cleaned: (x) => `${x.passed} de ${x.tests} tests pasan en la copia (${x.seconds} s).`,
        marked: (x) => `${x.places} sitios que romper, en ${x.files} ficheros. Una vuelta más, para ver qué test usa qué…`,
        recorded: (x) => `${x.judged} tests por probar, cada uno con una cosa rota cada vez…`,
        round: (x) => `  vuelta ${x.n}: ${x.noticed} de ${x.asked} avisaron (${x.seconds} s)`,
        restored: (x) => `  los tests cambiaron ${x.count} fichero(s) de la copia: repuestos`,
        "no-result": (x) => `  una vuelta no dio resultado${x.late ? " (parada en su límite de tiempo)" : ""}: ${x.log}`,
      },
      err: {
        "no-git": (d) => `${d} no está en un repositorio git: es git quien dice qué ficheros son del proyecto y cuáles son privados.`,
        "no-suite": () => "No se encontraron aquí tests que este comando sepa ejecutar: lee Jest, Vitest, PHPUnit 10 o posterior y cargo test, instalados en el proyecto.",
        "which-suite": (l) => `Este proyecto tiene ${l.length} conjuntos de tests. Elige uno: ${l.map((s) => "--suite " + s).join(" · ")}`,
        "bad-suite": (s, l) => `'${s}' no es uno de los conjuntos de tests de este proyecto: ${l.join(" · ")}`,
        busy: (d) => `Otra revisión está trabajando en ${d}. Espera a que acabe, o párala.`,
        "no-tests": (f) => `Los tests no dieron resultado en la copia. Lo que dijeron: ${f}`,
        "all-red": (n, f) => `Ninguno de los ${n} tests pasa en la copia, así que no se puede evaluar nada. Lo que les falta puede estar ignorado por git (--with <fichero o carpeta>), ser un secreto o un programa. Lo que dijeron: ${f}`,
        "no-code": () => "No se encontró código de este conjunto de tests que romper.",
        "no-parser": () => "El código no se puede leer: un proyecto JavaScript necesita su propio 'typescript' instalado, uno de PHP un 'php' que funcione.",
        "marks-broke-it": (f) => `La copia marcada no arranca, así que no se puede evaluar nada. Lo que dijo: ${f}`,
        "not-reached": (n, k) => `Solo ${k} de ${n} tests llegaron al código del proyecto: este conjunto lo ejecuta en otro sitio (una compilación, otro proceso, un navegador), donde esta revisión no puede seguirlo.`,
        "not-md": (f) => `${f}: el informe es un fichero .md.`,
        "not-ours": (f) => `${f} ya existe y no es un informe de este comando: se queda como está. Da otro nombre.`,
        "bad-with": (f) => `--with ${f}: no es un fichero ni una carpeta dentro de este proyecto.`,
        "old-rust": (f) => `Este Rust es demasiado antiguo para la revisión: necesita la versión 1.79 o posterior. Lo que dijo: ${f}`,
        "rust-risk": () => "Este conjunto de tests es de Rust. Mientras el código está roto, la revisión impide que el código del proyecto escriba en otro sitio, arranque programas o se conecte a otra máquina — pero no un paquete (crate) que lo haga por su cuenta. Si nada de lo que alcanzan estos tests puede borrar o enviar algo real, confírmalo con --trust-crates.",
      },
      title: (p, s) => `Revisión de los tests — ${p} · ${s}`,
      nothing: "No se cambió ni se borró nada: son candidatos, y cada uno es decisión tuya.",
      how: "Cada test se ejecutó en una copia con una cosa rota solo para él — una función que no responde nada, o responde lo contrario, una condición al revés. Un test que sigue verde se rompa lo que se rompa no protege nada.",
      counted: (t) => `${t.all} tests · ${t.judged} probados con el código roto${t.red ? ` · ${t.red} ya no estaban verdes` : ""}`,
      partial: (n) => `Se acabó el tiempo antes de preguntarlo todo (${n} intentos). Cada test se probó primero con todo roto a la vez, así que los que no notan nada son los primeros en aparecer; el mismo comando sigue desde aquí.`,
      unread: (n, l) => `${n} fichero(s) de código no se pudieron leer y quedaron enteros, así que ningún test se dio por inútil por lo que comprueba ahí: ${l.join(", ")}`,
      lists: { remove: "Pueden irse", merge: "Pueden juntarse", strengthen: "Por reforzar", functions: "Código que ningún test echaría de menos", look: "Por leer", unknown: "Sin evaluar" },
      about: {
        remove: "No notan nada, y lo que ejecutan lo comprueba otro test.",
        merge: "Otro test notó todo lo que notó este, y los dos están escritos igual, solo cambian los valores: un test con una tabla.",
        strengthen: "Siguen verdes con el código roto y ningún otro test lo nota — o su nombre dice que protegen algo importante. Mejor hacer que funcionen que borrarlos.",
        functions: "Hay tests que ejecutan estas funciones, y todos siguen verdes cuando no hacen nada.",
        look: "No ejecutan código del proyecto, así que romperlo no dice nada de ellos. Unos guardan lo que ninguna función hace (todos los textos traducidos, las opciones de un instalador); otros solo ven que las palabras no cambiaron.",
        unknown: "No hay conclusión sobre estos — no es señal de que no sirvan.",
      },
      why: { silent: "sigue verde se rompa lo que se rompa", absent: "solo comprueba que algo no aparece: también pasa cuando el código no devuelve nada", loop: "sus comprobaciones están dentro de un bucle: con una lista vacía no comprueba nada", bare: "no comprueba nada: solo ve si el código revienta", shared: "solo ejecuta lo que los demás tests también ejecutan (la preparación): lee qué compara", constant: "solo compara valores fijos", own: "no ejecuta ninguna función del proyecto: puede comprobar que un fichero existe, o sus propios datos", text: "lee ficheros como texto" },
      unknown: { outside: "ellos, o la preparación de su fichero, arrancan programas, usan la red o escriben en otro sitio", setup: "el código se ejecuta antes de que empiece el test", marked: "se ponen rojos en la copia marcada: necesitan que otro fichero de tests se ejecute antes, o el texto o la velocidad exacta del código", rough: "se ponen rojos con todo roto a la vez, y no se probó lo suficiente una cosa cada vez — no es señal de que no sirvan", few: "se pudo probar demasiado poco", together: "se ejecutan a la vez que otros de su fichero: no se sabe de quién es el código que se rompió", unread: "pueden comprobar código que no se pudo leer", unfound: "no se pudo encontrar su sitio en el fichero (dos con el mismo nombre, un nombre hecho al ejecutarse)", lost: "no dieron resultado en la copia marcada" },
      protects: { money: "dinero", security: "seguridad", data: "datos", bug: "un error antiguo" },
      protectsLine: (l) => `dice que protege: ${l.join(", ")}`,
      sameAs: (n, f) => `repite "${n}"${f ? ` (${f})` : ""}`,
      onlyOne: (l) => `el único test de: ${l.join(", ")}`,
      inner: (n, k) => (k > 1 ? `${k} funciones pequeñas sin nombre` : "una función pequeña sin nombre") + (n ? ` dentro de ${n}` : ""),
      ranBy: (n) => `${n} test(s) la ejecutan`,
      near: (n) => `Otros ${n} par(es) siguen el mismo camino en el código, pero comprueban algo propio: se quedan como están.`,
      more: (n) => `… y ${n} más en el informe`,
      none: "ninguno",
      clean: "No se encontró nada que borrar, juntar o reforzar.",
      wrote: (f) => `Informe: ${f}`,
      cleared: (n) => `${n} copia(s) guardada(s) borrada(s).`,
    },
    commentPage: {
      kicker: "Tus comentarios",
      how: "Pasa por encima de un párrafo y pulsa Comentar, o selecciona antes unas palabras.",
      changed: (n) => `${n} parte(s) cambiaron desde la última vez que lo viste.`,
      changedTag: "cambió",
      comment: "Comentar", whole: "Comentar el conjunto", fine: "Está bien así",
      notApproval: "Esto envía comentarios. No aprueba nada: eso sigue siendo en la conversación.",
      page: { send: "Enviar comentarios", remove: "Quitar", placeholder: "¿Qué cambiarías aquí?", sent: "Enviado. Vuelve a la conversación — cuando haya una versión nueva, esta página la carga sola.", sentFine: "Anotado. Vuelve a la conversación: la aprobación se pide allí.", lost: "No se pudo enviar: la página se cerró al otro lado. Tus comentarios quedan guardados aquí — pide la página otra vez." },
      badFile: (f) => `${f} no es un fichero de texto (.md, .markdown o .txt).`,
      tooBig: (f) => `${f} pesa más de 1 MB.`,
      badPhase: (p, l) => `'${p}' no tiene documento que comentar: ${l}.`,
      empty: (f) => `${f} está vacío o aún no existe: nada que comentar.`,
      open: (u) => `Abre en el navegador: ${u}`,
      waiting: "Esperando los comentarios…",
      timeout: "Nadie respondió a tiempo: la página se cerró. Lo escrito queda guardado en el navegador — ejecuta el mismo comando para seguir.",
      noServer: (e) => `No se pudo servir la página en esta máquina: ${e}`,
      fine2: "Sin comentarios: está bien así. (Esto no es una aprobación.)",
      heading: (n, f) => `${n} comentario(s) en ${f}:`,
      line: (n) => `línea ${n}`, onWhole: "sobre el conjunto",
    },
    releaseReport: {
      kicker: "Novedades",
      sections: { new: "Novedades", improved: "Mejoras", fixed: "Correcciones", internal: "Solo interno" },
      views: { version: "En esta versión", last: "Desde el último informe", all: "Desde el principio" },
      sinceReport: (v, d, n) => `Desde el informe de la versión ${v}, del ${d}${n > 1 ? ` — ${n} versiones` : ""}.`,
      firstReport: "Este es el primer informe.",
      sinceStart: (d) => `Desde la primera versión contada aquí, el ${d}.`,
      numVersions: (n) => (n === 1 ? "versión" : "versiones"),
      before: "Lo que ya existía antes",
      demo: "Véalo en funcionamiento",
      autogen: (v) => `AUTO-GENERADO por dev-spec — no editar a mano: edita notes.md y después dev-spec release ${v} --write.`,
      hint: "Para el cliente: palabras sencillas, lo que ya puede hacer, sin código ni IDs. Sustituye cada TODO y después: dev-spec release <version> --write",
      internalHint: "- slug — lo entregado que el cliente no notaría: queda fuera del informe",
      todoSummary: "TODO: dos o tres frases — qué trae esta versión y a quién.",
      todoItem: { new: "TODO: lo que ya puede hacer y antes no podía.", improved: "TODO: qué ha mejorado, tal como lo notará el cliente.", fixed: "TODO: qué fallaba y ya funciona." },
      check: {
        title: () => "La primera línea debe ser `# <Proyecto> <versión> — <AAAA-MM-DD>`, con el número de esta versión.",
        day: (n, l) => `Línea ${n}: '${l}' no es una fecha real (AAAA-MM-DD).`,
        section: (n, l) => `Línea ${n}: sección '${l}' desconocida — usa Novedades, Mejoras, Correcciones o Solo interno.`,
        item: (n, l) => `Línea ${n}: '${l}' no es un elemento — escríbelo como \`- **Título** — texto\`.`,
        summary: () => "Falta escribir el resumen.",
        todo: (n, t) => `Línea ${n}: ${t ? `'${t}'` : "un elemento"} aún necesita su título o su texto en palabras sencillas.`,
        empty: () => "Ningún elemento en Novedades, Mejoras o Correcciones.",
        missing: (f, t) => `'${t}' se entregó y ninguna línea lo cuenta — añade una con _Feature: ${f}_, o pon ${f} en Solo interno.`,
        "not-shipped": (f) => `'${f}' aún no se ha entregado (sin cierre ni aprobación de la ejecución) — quita la línea, o quita la marca _Feature:_ si se entregó fuera de las specs.`,
        marker: (n, s) => `Línea ${n}: la marca de la funcionalidad '${s}' no está escrita como _Feature: ${s}_ — el cliente la leería.`,
        earlier: (v, n, t) => `La versión ${v}, que este informe vuelve a contar, tiene ${n} cosa(s) por corregir: ${t} Míralas: ${DEV_SPEC} release ${v}`,
        early: (f, v) => `Un cambio en '${f}' se entregó después de que la versión ${v} lo nombrara: si esa línea no lo contaba, cuéntalo aquí.`,
        unfinished: (f) => `'${f}' tiene un cambio sin terminar: cuenta solo lo que ya funciona.`,
        skipped: (l, d) => `Entregado antes del ${d}, el día _Since:_ de estas notas, y sin contar en ninguna versión: ${l}.`,
        since: (f) => `--since solo sirve para empezar un borrador: estas notas ya existen, así que no cambió nada. El día es la línea _Since:_ de ${f}.`,
        later: (f, d) => `Entregado después del ${d} y sin contar: ${f} — cambia la fecha del título para incluirlo, o déjalo para la próxima versión.`,
        jargon: (t, w) => `'${t}' contiene '${w}': un cliente no sabe qué es eso.`,
        "demo-big": (f) => `El vídeo es demasiado grande para ir dentro de la página: envía ${f} junto con report.html.`,
        twice: (a, b) => `Las versiones ${a} y ${b} llevan el mismo número de informe: ${b} cuenta como aún sin contar. Si ese informe también se envió, pon el número siguiente en su línea _Reported:_.`,
        unreadable: (v) => `Las notas de la versión ${v} no tienen una línea de título legible: esa versión queda fuera.`,
      },
      badVersion: (v) => `'${v}' no es un nombre de versión: letras, cifras, '.', '_', '+' o '-', como máximo 60 caracteres.`,
      badSince: (v) => `since: '${v}' no es una fecha (AAAA-MM-DD).`,
      noNotes: (v) => `La versión ${v} aún no tiene notas — empieza con: ${DEV_SPEC} release ${v} --write`,
      exists: (f) => `${f} ya existe — no se escribió nada.`,
      changed: (f) => `${f} cambió mientras se hacía el informe — ejecuta el comando otra vez.`,
      notReady: (n) => `El informe no se escribió: ${n} cosa(s) por corregir en las notas.`,
      cli: {
        none: `Aún no hay versiones contadas. Empieza una: ${DEV_SPEC} release <version> --write`,
        untold: "Entregado y aún no contado en ninguna versión:",
        reported: (d) => `informe del ${d}`, notReported: "aún sin informe",
        line: (v, d, n, i, f, r) => `${v} · ${d} · ${n} novedad(es) · ${i} mejora(s) · ${f} corrección(es) · ${r}`,
        draft: (f) => `✎ ${f} — escribe cada TODO en palabras sencillas y ejecuta el mismo comando otra vez`,
        wouldDraft: (v, n) => `${v}: aún sin notas; ${n} elemento(s) entregado(s) sin contar. Haz el borrador: ${DEV_SPEC} release ${v} --write`,
        ready: (v) => `${v}: las notas están completas. Haz el informe: ${DEV_SPEC} release ${v} --write`,
        wrote: (f) => `✎ ${f} — ábrelo en el navegador; es un solo fichero, listo para enviar`,
        views: (a, b, c) => `En esta versión: ${a} · desde el último informe: ${b} · desde el principio: ${c}`,
      },
    },
    releaseNotes: {
      title: (proj) => `Notas de la versión — ${proj}`,
      autogen: "AUTO-GENERADO por dev-spec — no editar a mano. Para regenerar: spec_export {format: \"changelog\", write: true} (dev-spec changelog --write).",
      sinceDate: (d) => `Cambios desde ${d}`,
      sinceLast: (d) => `Cambios desde las últimas notas de la versión (${d})`,
      all: "Todos los cambios registrados en las specs",
      generated: (d) => `generadas el ${d}`,
      added: "Añadido",
      changed: "Cambiado",
      fixed: "Corregido",
      none: "Nada.",
      rootCause: (t) => `Causa raíz: ${t}`,
      noRootCause: "causa raíz sin escribir en bug.md",
      changeRequest: (n, phase, d) => `solicitud de cambio #${n} (${phase}, ${d})`,
      crParts: { added: (l) => `añadido: ${l}`, modified: (l) => `modificado: ${l}`, removed: (l) => `eliminado: ${l}`, reopened: (l) => `tareas reabiertas: ${l}` },
      wrote: (file, a, c, f) => `✎ generado ${file} — ${a} añadido(s) · ${c} cambiado(s) · ${f} corregido(s)`,
      nothingToWrite: (file) => `Nada que informar desde entonces — ${file} no se ha escrito y meta.changelogAt no cambia.`,
      badSince: (v) => `since: '${v}' no es una fecha ISO (AAAA-MM-DD, o una marca de tiempo ISO completa), 'last' ni 'all'.`,
      noLast: "Aún no se han escrito notas de la versión (roadmap.json meta.changelogAt no está definido) — se listan todos los cambios.",
    },
    gherkin: {
      autogen: "AUTO-GENERADO por dev-spec — no editar a mano. Para regenerar: spec_export {format: \"gherkin\"} (dev-spec export <feature> --gherkin).",
      source: (rel) => `Origen: ${rel} — un escenario por criterio de aceptación vigente; EARS → Dado (MIENTRAS / DONDE / SI) · Cuando (CUANDO) · Entonces (la cláusula DEBE).`,
      summaryLabel: "Resumen",
      template: (id) => `${id} — plantilla, aún sin escribir: omitido`,
      superseded: (id, by) => `${id} — reemplazado por ${by} (entregada): omitido`,
      unsplit: "cláusulas EARS sin separación limpia — el criterio entero es un único paso Entonces",
      noScenarios: "Aún sin criterios de aceptación vigentes.",
      spike: (slug) => `'${slug}' es un spike — no tiene criterios de aceptación que exportar en Gherkin (spec_export {name: "${slug}"} sin el formato gherkin exporta su documento).`,
      wroteMany: (n, scenarios) => `✎ generados ${n} fichero(s) .feature — ${scenarios} escenario(s)`,
      noFeatures: "Ninguna función activa con criterios de aceptación que exportar.",
    },
    trackerCsv: {
      autogen: "AUTO-GENERADO por dev-spec — no editar a mano; deja esta columna sin asignar. Para regenerar: spec_export {format: \"jira\" | \"linear\"} (dev-spec export --tracker jira|linear).",
      featureLine: (rel, tracks, phase, done, total) => `función dev-spec ${rel} · tracks ${tracks} · fase: ${phase} · ${done}/${total} tareas hechas`,
      acceptance: "Criterios de aceptación:",
      taskLine: (rel, n) => `tarea dev-spec #${n} — ${rel}`,
      wrote: (file, n) => `✎ generado ${file} — ${n} elemento(s) de trabajo`,
    },
    adr: {
      autogen: "AUTO-GENERADO por dev-spec a partir del registro de decisiones (.specs/<feature>/decisions.md) — registra las decisiones allí (spec_decide), nunca en este fichero. Para regenerar: spec_export {format: \"adr\"} (dev-spec export --adr --write).",
      h: { context: "Contexto y Planteamiento del Problema", outcome: "Resultado de la Decisión", consequences: "Consecuencias", more: "Más Información" },
      labels: { status: "Estado", date: "Fecha", supersedes: "Reemplaza", feature: "Función", entry: "Registro de decisiones", affects: "Afecta" },
      accepted: "Aceptada",
      supersededBy: (ref) => `Reemplazada por ${ref}`,
      indexTitle: (name) => `Registros de Decisiones de Arquitectura — ${name}`,
      indexIntro: (feature, log) => `Las decisiones de ${feature}, un fichero MADR cada una, a partir de su [registro de decisiones](${log}). El número de un ADR es el de su decisión: D-3 → 0003.`,
      projectIntro: "Las decisiones de todas las funciones, un fichero MADR cada una, numeradas por función: el número de un ADR es el de su decisión (D-3 → 0003).",
      cols: ["ADR", "Título", "Estado", "Fecha"],
      projectCols: ["Función", "ADR", "Título", "Estado", "Fecha"],
      archived: "archivada",
      discoveries: (list) => `No exportados como ADR — descubrimientos (lo que se aprendió, no lo que se decidió): ${list}.`,
      duplicates: (list) => `Escritas más de una vez en decisions.md — solo se exporta la primera entrada: ${list}.`,
      nothing: "Aún no hay decisiones registradas — ningún ADR que exportar.",
      removed: (file) => `✗ eliminado ${file} — ya ninguna decisión lo respalda`,
      stale: (file) => `obsoleto: ${file} — --write lo elimina (ya ninguna decisión lo respalda)`,
      summary: (n, w, u, r) => `ADR: ${n} — ${w} fichero(s) generado(s) · ${u} sin cambios · ${r} eliminado(s)`,
    },
    milestone: {
      title: "Hitos",
      cols: ["Hito", "Fecha", "Funciones", "Hechas", "ETA", "Estado"],
      status: { "on-track": "a tiempo", "at-risk": "en riesgo", late: "retrasado", done: "completado" },
      archivedLabel: "archivadas",
      line: (name, date, done, total, eta, status, feats, archived) => `${name} — ${date} · ${done}/${total} función(es) hechas · ETA ${eta || "—"} · ${status} · ${feats || "—"}${archived ? ` (archivadas: ${archived})` : ""}`,
      head: (n, today) => `${n} hito(s) — hoy ${today}:`,
      none: "Aún sin hitos — añade uno: " + DEV_SPEC + " milestone add <nombre> <AAAA-MM-DD> <funciones…> (spec_roadmap_edit {kind: \"milestone\", action: \"add\", name, date, features}).",
      added: (name, date, list) => `Hito '${name}' añadido — ${date}: ${list}`,
      updated: (name, date, list) => `Hito '${name}' actualizado — ${date}: ${list}`,
      removed: (name) => `Hito '${name}' eliminado.`,
      attention: {
        late: (date, done, total, eta) => `hito retrasado — su fecha ${date} ya pasó con ${done}/${total} función(es) hechas${eta ? ` (ETA ${eta})` : ""}`,
        "eta-after-date": (date, eta) => `hito en riesgo — el ETA más tardío de sus funciones (${eta}) es posterior a su fecha ${date}`,
        "eta-unknown": (date, eta, list) => `hito en riesgo — aún sin ETA para ${list} (fecha ${date}): datos de velocidad insuficientes, o aún sin tareas`,
        "no-features": (date) => `hito en riesgo — ya no le queda ninguna función activa (fecha ${date})`,
        invalid: (n, names, rel) => `${n} entrada(s) no válida(s) (${names}) en ${rel} — ignoradas: sin estado, y renombrar / archivar / eliminar / restaurar una función no las actualiza; corrígelas a mano (un nombre válido, un día AAAA-MM-DD real, listas de slugs de funciones, una entrada por nombre).`,
        notList: (rel) => `${rel} → meta.milestones no es una lista — no se lee ningún hito, y renombrar / archivar / eliminar / restaurar una función no lo actualiza; corrígelo a mano.`,
      },
      nameRequired: "Indica el nombre del hito (name).",
      badName: (v) => `nombre de hito no válido '${v}' — letras, dígitos, espacios y . _ : # ( ) + - (hasta 60 caracteres, empezando por una letra o un dígito).`,
      badDate: (v) => `date: '${v}' no es un día en formato AAAA-MM-DD (p. ej. 2026-10-31).`,
      noFeatures: "Indica al menos una función del hito (features).",
      unknownFeatures: (list) => `Cada función del hito debe ser una función activa existente — no encontrada(s): ${list}`,
      tooMany: (max) => `como máximo ${max} hitos — elimina uno primero (${DEV_SPEC} milestone rm <nombre>).`,
      tooManyFeatures: (max) => `como máximo ${max} funciones por hito.`,
      notFound: (name, list) => `No existe el hito '${name}' (hitos: ${list}).`,
      badStored: (rel) => `${rel} → meta.milestones no es una lista de {name, date, features} como los escribe milestone add (un nombre válido, un día AAAA-MM-DD real, una entrada por nombre) — corrígelo a mano; me niego a cambiarlo.`,
      notesTitle: (title, name) => `${title} — ${name}`,
      notesScope: (name, date, list) => `Hito ${name} (${date}): ${list}`,
      notesAutogen: "AUTO-GENERADO por dev-spec — no editar a mano. Para regenerar: spec_export {format: \"changelog\", milestone, write: true} (dev-spec changelog --milestone <nombre> --write).",
      nothingToWrite: (file) => `Nada que informar para este hito — ${file} no se ha escrito.`,
    },

    governance: {
      rolesShape: "approvalRoles debe asociar fases a listas de roles, p. ej. {\"requirements\": [\"product\"], \"design\": [\"tech\", \"security\"]} (CLI: --roles requirements=product,design=tech+security; --roles none los elimina)",
      rolesPhase: (phase, known) => `approvalRoles: fase desconocida '${phase}' (conocidas: ${known})`,
      rolesEmpty: (phase) => `approvalRoles.${phase}: indica al menos un rol`,
      badRole: (role) => `nombre de rol no válido '${role}' — usa letras, dígitos, '-', '_' o '.' (40 caracteres como máximo)`,
      rolesSet: (summary) => `Roles de aprobación: ${summary} — cada fase indicada solo cuenta como aprobada cuando todos los roles han validado su contenido actual (spec_approve {role} / --role).`,
      rolesCleared: "Roles de aprobación eliminados — cada fase vuelve a necesitar una sola aprobación.",
      phaseRequired: "Indica la fase que apruebas — o through: <fase> (CLI: --through <fase>) para avanzar rápido hasta ella.",
      roleRequired: (phase, slug, roles) => `'${phase}' se valida por rol (${roles}) — indica el rol con el que validas: /approve ${slug} ${phase} --role <rol> (spec_approve {role}). No se ha registrado nada.`,
      roleNotListed: (role, phase, roles) => `'${role}' no es un rol que valide '${phase}' (roles: ${roles}) — no se ha registrado nada.`,
      missing: (list) => `${list.length > 1 ? "faltan los roles" : "falta el rol"}: ${list.join(", ")}`,
      stepForced: (ids) => ` (forzada: ${ids.join(", ")})`,
      signedOff: (phase, slug, role) => `'${phase}' de ${slug} validada como ${role} ✓`,
      signedForced: (ids) => `Validado con force — las verificaciones que fallan quedan registradas con la validación: ${ids}.`,
      stillPending: (phase, missing) => `'${phase}' sigue pendiente hasta que todos los roles validen su contenido actual — ${missing}.`,
      approvedByRoles: (phase, roles) => `'${phase}' está aprobada — todos los roles validaron el contenido actual: ${roles}.`,
      sameSigner: (by, phase, roles) => `Nota: ${by} validó '${phase}' por varios roles (${roles}) — las validaciones por rol suponen personas distintas.`,
      staleSignOffs: (list) => `las validaciones hechas antes de que cambiara el artefacto ya no cuentan (vuelve a validar el contenido actual): ${list}`,
      resigning: (list) => `nueva validación en curso (la fase sigue aprobada como estaba hasta que todos los roles validen el nuevo contenido): ${list}`,
      unsigned: (list) => `aprobado sin las validaciones por rol que ahora se exigen (aprobado antes de configurar o cambiar los roles — cuenta como aprobado por un rol desconocido; pide a cada rol que vuelva a validar): ${list}`,
      approveRoles: (phase, slug, missing, signed, first) => `Revisa y valida '${phase}' — ${missing}${signed ? ` (ya validaron: ${signed})` : ""}: /approve ${slug} ${phase} --role ${first}.`,
      signedAll: (roles) => `todos los roles validaron: ${roles} — aún no aprobada`,
      signoffsComplete: (list, cmd) => `todos los roles validaron, pero la fase nunca se aprobó (las validaciones se registraron por separado — en dos ramas combinadas, o antes de retirar un rol): ${list} — uno de esos roles vuelve a validar para completarla: ${cmd}`,
      completeSignoffs: (phase, slug, signed, first) => `Todos los roles validaron '${phase}' (${signed}), pero aún no está aprobada — las validaciones se registraron por separado (¿dos ramas combinadas?). Uno de ellos vuelve a validar para completarla: /approve ${slug} ${phase} --role ${first}.`,
      roadmapAwaiting: (list) => `esperando validación por rol: ${list}`,
      resignHint: (list, cmd) => `Cada rol vuelve a validar el nuevo contenido — ${list}: ${cmd}.`,
      ffBoth: "Pasa una fase o through (el avance rápido), no ambas.",
      ffExecution: "El avance rápido cubre solo las fases de planificación (como mucho hasta 'tasks') — valida 'execution' aparte, después de /spec-finish.",
      ffNotActive: (phase, slug) => `'${phase}' no es una fase aprobable de '${slug}' ahora mismo (su track está desactivado, o el plan que valida aún no existe) — no se ha aprobado nada.`,
      ffNothing: (slug, through) => `Nada que avanzar: todas las fases activas de '${slug}' hasta '${through}' ya están aprobadas.`,
      ffDone: (slug, list, through) => `Avance rápido de '${slug}': aprobadas ${list}, en orden, cada una por su propio gate — todas las fases hasta '${through}' están aprobadas.`,
      ffStopped: (slug, phase, list, why) => `El avance rápido de '${slug}' se detuvo en '${phase}'${list ? ` (aprobadas antes: ${list})` : " (nada aprobado)"} — ${why}`,
      ffWhyRefused: (ids, lines, slug, phase) => `su gate la rechaza — verificaciones que fallan: ${ids}.\n${lines}\nCorrígelas (detalles: /spec-doctor ${slug}) y vuelve a ejecutar el avance rápido (se reanuda en '${phase}').`,
      ffWhyRoles: (missing) => `validada, pero espera a los demás roles (${missing}) — las fases siguientes no pueden aprobarse antes que ella.`,
      ffWhyRole: (roles, slug, phase, through, given) => (given ? `'${given}' no es un rol que valide '${phase}' (roles: ${roles})` : `'${phase}' se valida por rol (${roles})`) +
        ` — no se ha registrado nada para '${phase}'. Vuelve a ejecutar el avance rápido con el rol con el que validas: /approve ${slug} --through ${through} --role <rol> (CLI: ${DEV_SPEC} approve ${slug} --through ${through} --role <rol>); se reanuda en '${phase}'.`,
      ffHint: (slug, list, role) => `Todos los artefactos de planificación hasta las tareas están rellenados y pasan su gate — avance rápido: /approve ${slug} --through tasks${role ? " --role " + role : ""} (CLI: ${DEV_SPEC} approve ${slug} --through tasks${role ? " --role " + role : ""}) aprueba ${list} en orden, cada una por su propio gate.`,
      ffHintTests: (slug, list, through, role) => `Todos los artefactos de planificación hasta ${through} están rellenados y pasan su gate — avance rápido: /approve ${slug} --through ${through}${role ? " --role " + role : ""} (CLI: ${DEV_SPEC} approve ${slug} --through ${through}${role ? " --role " + role : ""}) aprueba ${list} en orden, cada una por su propio gate. Después la Fase 4: escribe las pruebas que fallan / los conjuntos de evaluación (/spec ${slug} tests), aprueba las pruebas y luego las tareas.`,
      batch: (n) => `  aprobaciones en lote (avance rápido): ${n}`,
    },

    undo: {
      unticked: (n, slug, runnable, stale) => `La tarea ${n} vuelve a estar abierta (desmarcada).` +
        (stale ? ` Su evidencia registrada deja de contar — volver a marcarla exige ${runnable ? `una nueva ejecución de su comando _Verify:_: ${DEV_SPEC} done ${slug} ${n} --run` : "nueva evidencia"}.` : ""),
      alreadyOpen: (n) => `La tarea ${n} no está marcada — nada que deshacer.`,
      redKept: (n, slug, day) => `Su ejecución en rojo del ${day} (la prueba de _Expect: fail_) se mantiene: volver a marcarla exige una nueva ejecución de su comando _Verify:_ — con el arreglo hecho, una ejecución correcta cuenta como el arreglo que pone la prueba en verde: ${DEV_SPEC} done ${slug} ${n} --run.`,
      duplicateTicked: (n, list) => `Varias tareas marcadas comparten el número ${n} (${list}) — undo no puede saber cuál de las marcas fue el error. Renuméralas primero para que cada número sea único (doctor: duplicate-tasks) y después deshaz la que se marcó por error. No se ha cambiado nada.`,
      duplicateItem: (line, text) => `línea ${line}: "${text}"`,
      reopened: (slug) => `'${slug}' ya estaba terminada o aprobada — cuando la tarea vuelva a estar hecha, termínala de nuevo (/spec-finish ${slug}) y vuelve a aprobar la ejecución (/approve ${slug} execution).`,
      noEvidence: "undo no acepta evidencia — solo desmarca la tarea (registra la nueva ejecución cuando la vuelvas a marcar).",
      reasonNeedsUndo: "reason acompaña a undo (spec_complete_task {undo: true, reason} / " + DEV_SPEC + " undone <feature> <n> --reason \"…\") — al marcar una tarea se registra evidencia.",
      badReason: (max) => `reason debe ser texto (una línea, como máximo ${max} caracteres).`,
      staleNote: (n, slug, runnable) => `Tarea ${n}: se desmarcó después de registrar esta evidencia — sigue sin verificar hasta que se registre ` +
        (runnable ? `una nueva ejecución: ${DEV_SPEC} done ${slug} ${n} --run` : "nueva evidencia."),
      label: "desmarcada después de registrar esta evidencia",
      cliDone: (n, done, total) => `Tarea ${n} desmarcada. ${done}/${total}`,
      cliAlready: (n, done, total) => `La tarea ${n} no estaba marcada. ${done}/${total}`,
      driftWhy: (list) => `desmarcada(s) después: ${list}`,
      signOffWhy: (list) => `la desmarcación de ${list}`,
    },
    revoke: {
      revoked: (phase, slug) => `Aprobación de '${phase}' revocada en ${slug} — la fase vuelve a estar pendiente (doctor, next_action y spec_finish la piden).`,
      withdrawn: (phase, slug, roles) => `Retiradas las aprobaciones por rol en espera para '${phase}' de ${slug}: ${roles} — aún no había nada aprobado.`,
      signOffsToo: (roles) => `También se retiraron las aprobaciones por rol que estaban en espera: ${roles}.`,
      laterStay: (list, phase) => `Nada en cascada: las fases siguientes siguen aprobadas (${list}); aprobar otra fase se rechaza (phase-order) hasta que '${phase}' vuelva a aprobarse.`,
      notApproved: (phase, slug) => `'${phase}' no está aprobada en ${slug} y ninguna aprobación por rol está en espera — nada que revocar.`,
      changedSincePreview: (phase, slug) => `Nada revocado: lo que tiene '${phase}' de ${slug} cambió después de pedir al usuario que confirmara la revocación (aprobada de nuevo, o revocada, entretanto) — pregúntale otra vez, para que confirme lo que hay ahora.`,
      roleRequired: (phase, slug, roles) => `'${phase}' se valida por rol (${roles}) — una revocación indica el rol que revoca: /approve ${slug} ${phase} --revoke --role <rol>. No se ha registrado nada.`,
      noSignOff: (role, phase, slug, waiting) => `'${role}' no tiene ninguna validación en espera para '${phase}' de ${slug} — nada que retirar (en espera: ${waiting}); cada rol retira solo la suya.`,
      phaseRequired: "Indica la fase cuya aprobación quieres revocar.",
      noThrough: "revoke acepta una sola fase — no through (el avance rápido).",
      noForce: "revoke no acepta force ni expires — elimina una aprobación; reason dice por qué.",
      driftWhy: (list) => `aprobación revocada: ${list} (apruébala de nuevo antes de volver a cerrarla)`,
      signOffWhy: (list) => `la revocación de ${list}`,
    },
    waiver: {
      badExpires: (v, max) => `expires debe ser una fecha ISO (AAAA-MM-DD, hoy o después en UTC — válida hasta el final de ese día, UTC — como máximo dentro de ${max} días) o un número de días (30d, 1–${max}) — recibido: ${v}.`,
      needsForce: "reason / expires describen una excepción (waiver) — van con force (reason también con revoke).",
      notForced: "El gate pasó — no se eximió nada: el motivo / la caducidad no se registraron.",
      recorded: (reason, expires) => `Excepción registrada${reason ? `: ${reason}` : ""}${expires ? ` (vence el ${expires})` : ""}.`,
      doctor: (list, slug) => `aprobaciones forzadas cuya excepción caducó: ${list} — corrige las comprobaciones que fallan y vuelve a aprobar sin force (/approve ${slug} <fase>), o renueva la excepción (/approve ${slug} <fase> --force --reason "…" --expires 30d)`,
      expiredItem: (phase, expires, reason) => `${phase} (caducó el ${expires}${reason ? ` — ${reason}` : ""})`,
      roadmapItem: (phase, reason, expires, expired) => `${phase} (${[reason ? `excepción: ${reason}` : "excepción", expires ? (expired ? `CADUCADA el ${expires}` : `hasta el ${expires}`) : null].filter(Boolean).join(", ")})`,
      waives: (ids) => `La aprobación forzada de execution, dada por el usuario, exime: ${ids}.`,
      prHeading: "## Gates eximidos (aprobaciones forzadas)",
      prLine: (phase, failing, reason, expires, expired) => `- ${phase} — forzada pese a: ${failing || "—"} · ${reason ? `motivo: ${reason}` : "sin motivo registrado"}${expires ? ` · ${expired ? "CADUCADA el" : "vence el"} ${expires}` : ""}`,
      finishWarn: (list, slug) => `excepciones caducadas en aprobaciones forzadas: ${list} — vuelve a aprobar esas fases sin force, o renueva la excepción (${DEV_SPEC} approve ${slug} <fase> --force --reason "…" --expires 30d)`,
    },

    forecast: {
      colEta: "Previsión",
      etaCell: (eta, low, high) => `${eta}${low ? ` (${low}…${high})` : ""}`,
      cliEta: (eta, low, high) => `previsión ${eta}${low ? ` (${low}…${high})` : ""}`,
      velocity: (v) => `Velocidad: ${v.pointsPerDay} punto(s)/día laborable — ${v.completed} tarea(s), ${v.points} punto(s) completados desde ${v.since} (últimos ${v.windowDays} días)`,
      notEnough: (v) => `Velocidad: aún no hay datos suficientes — ${v.completed} de las ${v.minTasks} tareas completadas que una previsión necesita en los últimos ${v.windowDays} días`,
      metricsVelocity: (v) => (v.completed ? `  velocidad: ${v.pointsPerDay} punto(s)/día laborable (${v.completed} tarea(s), ${v.points} punto(s) desde ${v.since}, últimos ${v.windowDays} días)${v.enough ? "" : ` — aún no hay datos suficientes para una previsión (se necesitan ${v.minTasks})`}`
        : `  velocidad: ninguna tarea completada en los últimos ${v.windowDays} días`),
      etaNote: (pct) => `Previsión = puntos pendientes ÷ velocidad, en días laborables (±${pct}%) · \`_Size: XS|S|M|L|XL_\` en una tarea = 1/2/3/5/8 puntos; una tarea sin tamaño cuenta como la mediana de su función (si no, M) · una función que espera una dependencia empieza después de la previsión de esa.`,
      overlap: {
        attentionActive: (other, files) => `planifica los mismos ficheros que ${other}: ${files} — ordénalas (spec_roadmap_edit {kind: "depend"}) o declara _Supersedes:_ si una sustituye el comportamiento de la otra`,
        attentionFinished: (other, files) => `planifica ficheros de la línea base de cierre de ${other}: ${files} — declara _Supersedes: ${other}/US-n.AC-m_ donde sustituye ese comportamiento, o spec_drift señalará ${other} después del merge`,
        doctorActive: (list, slug) => `hay tareas pendientes que planifican los mismos ficheros que otra función activa — ${list}: ambas los tocan en el merge y una deriva sin aviso. Ordena las dos (spec_roadmap_edit {kind: "depend", name: "${slug}", add: ["<otra>"]} · ${DEV_SPEC} depend ${slug} <otra>) o, donde una sustituye el comportamiento de la otra, declara _Supersedes: <otra>/US-n.AC-m_`,
        doctorFinished: (list, slug) => `hay tareas pendientes que planifican ficheros que una función cerrada registró en su línea base de drift — ${list}: después del merge, spec_drift la señala. Declara _Supersedes: <función>/US-n.AC-m_ en los criterios de ${slug} que sustituyen su comportamiento, haz que ${slug} dependa de ella donde se apoya en ella (spec_roadmap_edit {kind: "depend", name: "${slug}", add: ["<función>"]} · ${DEV_SPEC} depend ${slug} --add <función>), o vuelve a cerrarla después del merge (spec_finish)`,
        hookLine: (n, list) => `⚠ ${n} solapamiento(s) de ficheros entre funciones: ${list} — ejecuta /spec-doctor en ellas (ordénalas con /roadmap depend, o declara _Supersedes:_)`,
        cliHead: (n) => `⚠ ${n} solapamiento(s) de ficheros entre funciones:`,
        cliActive: (a, b, files) => `  ${a} ↔ ${b}: ${files}`,
        cliFinished: (a, b, files) => `  ${a} → ${b} (cerrada): ${files}`,
        more: (n) => `+${n} más`,
      },
    },

    // rojo → verde (_Expect: fail_), verificaciones del proyecto (roadmap.json meta.checks) + la suite al final, `dev-spec log`.
    redGreen: {
      passRefused: (n) => `La tarea ${n} espera que su prueba FALLE (_Expect: fail_), pero la ejecución pasó (exit 0) — la prueba aún no falla, así que no prueba nada. Hazla fallar por la razón correcta (una aserción, "no implementado" — no una errata ni un import que falta) y registra esa ejecución. No la marco como hecha.`,
      passTicked: (n) => `La tarea ${n} está marcada, pero espera que su prueba FALLE (_Expect: fail_) y esta ejecución pasó (exit 0) sin ninguna ejecución en rojo registrada antes — la prueba no prueba nada: registrado; la tarea cuenta como no verificada hasta que se registre una ejecución que falle (en rojo).`,
      cantRun: (n, code, ticked) => `Tarea ${n}: exit ${code} significa que el propio comando no pudo ejecutarse (no encontrado / no ejecutable) — eso no es una prueba en rojo (_Expect: fail_). Corrige el comando _Verify:_ y registra después la ejecución que falla. ` + (ticked ? "Registrado; la tarea cuenta ahora como no verificada." : "No la marco como hecha."),
      passAfterRed: (n, day) => `Tarea ${n}: su prueba pasa ahora — es lo esperado tras el arreglo; la ejecución en rojo registrada el ${day} sigue siendo la prueba (_Expect: fail_).`,
      unexpectedPassNote: (n, slug) => `La tarea ${n} espera que su prueba FALLE (_Expect: fail_), pero su última ejecución pasó sin ninguna ejecución en rojo antes — sigue sin verificar hasta que se registre una ejecución que falle: ${DEV_SPEC} done ${slug} ${n} --run`,
      redRecorded: (n, code) => `  ✓ ejecución en rojo registrada para la tarea ${n} (exit ${code}) — la prueba falla antes de su arreglo, como espera _Expect: fail_.`,
      shellNotRed: (cmd) => `la shell predeterminada de Windows (cmd.exe) no pudo ejecutar \`${cmd}\` tal como está escrito — eso no es una prueba en rojo (_Expect: fail_). No se registró nada; la tarea sigue abierta.`,
      pwshNotRed: (cmd, what) => `PowerShell no pudo analizar \`${cmd}\` (${what}) — el comando nunca se ejecutó, así que eso no es una prueba en rojo (_Expect: fail_). No se registró nada; la tarea sigue abierta. Windows PowerShell 5.1 no tiene && / || (usa ; o pwsh 7).`,
      shParseNotRed: (cmd, what, shell) => `la shell ${shell} no pudo analizar \`${cmd}\` (${what}) — el comando nunca se ejecutó, así que eso no es una prueba en rojo (_Expect: fail_). No se registró nada; la tarea sigue abierta. Corrige la línea del _Verify:_ para que la shell la analice tal como está escrita — por ejemplo, un <…> que quedó en ella se lee como una redirección: escribe el comando real.`,
      cantRunOutput: (n, code, what, ticked) => `Tarea ${n}: la ejecución salió con exit ${code}, pero su salida muestra que la prueba ni llegó a ejecutarse (${what}) — eso no es una prueba en rojo (_Expect: fail_): un fichero de prueba, módulo o script que falta no es la razón correcta. Escribe la prueba para que falle en una aserción (o "no implementado") y registra esa ejecución. ` + (ticked ? "Registrado; la tarea cuenta ahora como no verificada." : "No la marco como hecha."),
      notRed: (cmd, what) => `\`${cmd}\` falló, pero su salida muestra que la prueba ni llegó a ejecutarse (${what}) — eso no es una prueba en rojo (_Expect: fail_): un fichero de prueba, módulo o script que falta no es la razón correcta. No se registró nada; la tarea sigue abierta. Escribe la prueba para que falle en una aserción (o "no implementado"); después, repite el done --run.`,
      crashNotRed: (n, code, ticked) => `Tarea ${n}: la ejecución terminó en un crash (exit ${code} — una señal como SIGSEGV / SIGABRT, o un código de crash de Windows) — eso no es una prueba en rojo (_Expect: fail_): un crash no es la prueba fallando por la razón correcta. Haz que la prueba falle en una aserción (o "no implementado") y registra esa ejecución. ` + (ticked ? "Registrado; la tarea cuenta ahora como no verificada." : "No la marco como hecha."),
      prRed: "la ejecución en rojo esperada (_Expect: fail_)",
      prRedKept: (code, day) => `ejecución en rojo antes del arreglo: exit ${code}${day ? " el " + day : ""}`,
      doctorMissing: (list) => `T-IDs puestos en verde por tareas hechas sin una ejecución en rojo registrada: ${list} — una prueba que nunca falló no prueba nada. Marca la tarea que la escribe con _Expect: fail_ y registra su ejecución que falla antes del arreglo (${DEV_SPEC} done <función> <n> --run).`,
      doctorOk: (n) => `todos los T-IDs puestos en verde por tareas hechas (${n}) tienen una ejecución en rojo registrada`,
      briefExpect: "**Resultado esperado: FALLO** (_Expect: fail_) — la ejecución debe terminar con un exit distinto de cero: la prueba falla por la razón correcta antes del arreglo (una aserción / no implementado — no una errata, un import que falta o un comando que no se ejecuta). Una ejecución que pase se rechaza: significaría que la prueba no prueba nada.",
      dodExpect: "La ejecución del _Verify:_ debe FALLAR (exit distinto de cero) por la razón correcta — pon en el informe el comando, su exit code y el fallo; queda registrada como la ejecución en rojo de la tarea.",
      naVerify: (n, slug) => `La tarea ${n} tiene _Expect: fail_: su prueba es una ejecución que FALLA (la prueba en rojo antes del arreglo) — una ejecución que pasa no cuenta. Registra la ejecución en rojo (${DEV_SPEC} done ${slug} ${n} --run mientras la prueba falla — antes del arreglo, o con el arreglo guardado en un stash), o quita _Expect: fail_ si la tarea no es una prueba en rojo.`,
    },
    guardian: {
      offer: (installed, project) => `${installed && project ? "dev-guardian está instalado y este proyecto tiene .guardian/" : installed ? "dev-guardian está instalado" : "Este proyecto tiene .guardian/ (dev-guardian)"}: ${DEV_SPEC} init --guardian (spec_init {guardian: true}) añade su gate como la verificación del proyecto 'guardian' — /spec-finish (finish --run) ejecuta entonces el escaneo de dev-guardian, que tarda minutos y necesita sus escáneres (Semgrep, Gitleaks, Trivy…).`,
      on: (cmd) => `El gate de dev-guardian es la verificación del proyecto 'guardian' (${cmd} — .specs/guardian.cjs ejecuta el dev-guardian instalado). Vale para todo el proyecto: meta.checks y el lanzador van en el commit, así que el finish de cada clon lo ejecuta, y cada máquina que cierra una función necesita dev-guardian y sus escáneres (Semgrep, Gitleaks, Trivy). finish --run la ejecuta; un finding nuevo de gravedad high o superior bloquea el finish hasta que se corrija — para aceptar un finding revisado, el usuario lo suprime en la propia línea con un motivo, nunca con \`baseline update\` (acepta todos los findings actuales).`,
      initBaseline: "Aún no hay baseline (.guardian/baseline.json) — sin ella, todos los findings que ya existen cuentan como nuevos. Regístrala ahora, antes de que una funcionalidad añada código (es un paso del usuario): node .specs/guardian.cjs baseline update --project . — y haz commit de .guardian/baseline.json.",
      initIgnore: (lines) => `dev-spec solo escribe dentro de .specs/ — añade al .gitignore del proyecto: ${lines.join(" · ")} (los informes de dev-guardian quedan fuera de git; los ficheros que comparte un equipo — la baseline, los presupuestos, los ajustes de los hooks y scan.yml — quedan dentro).`,
      off: "La verificación del proyecto 'guardian' está desactivada (meta.checks.guardian y .specs/guardian.cjs eliminados).",
      badValue: (v) => `--guardian acepta on u off (recibido '${v}') — un --guardian sin valor es on`,
      pass: (failOn, n) => `dev-guardian: pasa — ningún finding nuevo de gravedad ${failOn} o superior` + (n ? ` (${n} nuevo(s) por debajo)` : ""),
      blocked: (n, failOn, own) => (n == null ? `dev-guardian: el gate falló — un finding nuevo de gravedad ${failOn} o superior (no se pudo leer su informe JSON)`
        : `dev-guardian: ${n} finding(s) nuevo(s) de gravedad ${failOn} o superior` + (own ? `, ${own} en los ficheros de esta funcionalidad` : "")),
      incomplete: (gaps) => `dev-guardian no pudo ejecutar todos los escáneres o leer todos los cambios (escaneo incompleto${gaps ? ": " + gaps : ""})`,
      config: (m) => `dev-guardian no dio resultado — un error de configuración o de uso${m ? ": " + m : ""}`,
      notFound: "no se encontró dev-guardian — instala el plugin dev-guardian, o define DEV_GUARDIAN_CLI con la ruta de su cli/dev-guardian.mjs",
      noLauncher: `falta el lanzador de la verificación, .specs/guardian.cjs — ${DEV_SPEC} init --guardian lo vuelve a escribir`,
      exited: (code) => `dev-guardian terminó con exit ${code == null ? "?" : code}`,
      noBaseline: " — sin baseline: todos los findings que ya existen cuentan como nuevos",
      override: (p) => ` (dev-guardian de DEV_GUARDIAN_CLI=${p})`,
      // 1.33: el cambio desde la base de la funcionalidad, leído en busca de pruebas debilitadas (el test-integrity de dev-guardian 3.8.0)
      diffBase: (ref) => ` · el cambio desde ${ref} revisado en busca de pruebas debilitadas (y, con dev-guardian 3.17+, supresiones añadidas)`,
      diffBaseUncommitted: (ref) => ` · solo el trabajo aún sin commit revisado en busca de pruebas debilitadas y, con dev-guardian 3.17+, supresiones añadidas (${ref} ya contiene los commits de esta rama)`,
      accepted: (t, p, o) => [t ? `${t} fichero(s) sin analizar (aceptado(s) en .guardian/scan.yml)` : "", p ? `${p} fichero(s) leído(s) solo en parte (aceptado(s) con --accept-partial-parse)` : "",
        o ? `${o} otra(s) laguna(s) aceptada(s)` : ""].filter(Boolean).join(" · "),
      acceptedWarn: (what) => `el gate de dev-guardian pasó con ${what} — revisa a mano un cambio en esos ficheros: un finding donde ningún escáner miró pasa el gate.`,
      acceptedOwn: (file, kind) => (kind === "partial_parse" ? `${file} es de esta funcionalidad y solo se leyó en parte (análisis parcial aceptado)` : `${file} es de esta funcionalidad y no se analizó (timeout aceptado)`),
      acceptedOwnWarn: (text, n) => `${text} — ${n === 1 ? "revísalo" : "revísalos"} a mano.`,
      acceptedLine: (line) => `aceptado (no bloquea): ${line}`,
      notes: (n) => `${n} nota(s) de cobertura (no bloquean)`,
      noteLine: (line) => `nota (no bloquea): ${line}`,
      staleTimeouts: (n, files) => `${n} ${n === 1 ? "entrada obsoleta" : "entradas obsoletas"} de accept_timeouts en .guardian/scan.yml${files ? " (" + files + ")" : ""} — ${n === 1 ? "elimínala" : "elimínalas"}, o un timeout futuro en ${n === 1 ? "ese fichero" : "esos ficheros"} se acepta sin que nadie lo vea.`,
      update: (v) => `actualiza dev-guardian (Claude Code: /plugin) — ${v ? "esta ejecución usó la " + v + ", el gate necesita la 3.2.1 o posterior" : "esta ejecución no indicó versión (la 3.3.0 y posteriores la indican); el gate necesita la 3.2.1 o posterior"}`,
      updateHint: (slug) => `Actualiza el plugin dev-guardian (3.2.1 o posterior — Claude Code: /plugin) y vuelve a ejecutar la verificación: ${DEV_SPEC} finish ${slug} --run.`,
      finding: (at, rule, severity, own, kind) => `${at} ${kind === "test" ? "prueba debilitada: " : kind === "suppression" ? "supresión añadida: " : kind === "personal" ? "datos personales añadidos: " : ""}${rule} (${severity})` + (own ? " [esta funcionalidad]" : ""),
      integrityWarn: (n, failOn, list, kinds) => {
        const k = checkNames(kinds, { test: "de integridad de las pruebas", suppression: "de supresiones", personal: "de datos personales" });
        return `dev-guardian: ${n} finding(s) nuevo(s) ${k.length > 1 ? "de sus verificaciones " : "de su verificación "}${andJoin(k, " y ")} por debajo de --fail-on ${failOn}${list ? " — " + list : ""}. No bloquean: el usuario decide cada uno — una eliminación de prueba que aprobó se queda; a una supresión que quiso, dale un motivo — la que ya tiene un motivo, o un fichero de ignore o de configuración de un escáner que el cambio edita, se queda aquí para que el usuario la confirme; a la que un bundle generado copia de sus dependencias, añade el bundle a .guardianignore; datos personales (la ruta de la carpeta personal de esta máquina, el email de git, un término de la lista privada): sustitúyelos por una ruta relativa, ~ o un valor inventado; si no, corrígelo y vuelve a ejecutar la verificación.`;
      },
      deferralBlocker: (list, slug) => `dev-guardian: el cambio añade marcadores de aplazamiento que no nombran ninguna tarea ni issue${list ? " — " + list : ""}. Un comentario TODO / FIXME / XXX / HACK que el cambio añade es trabajo dejado para después: nombra justo después de la palabra dónde queda registrado — TODO(T-<n>) para uno de los ID de prueba de esta funcionalidad, TODO(#<issue>) para una issue (el id no se comprueba) — o quítalo (haz el trabajo ahora, o borra una nota a la que ya no le queda nada por hacer); luego vuelve a ejecutar la verificación: ${DEV_SPEC} finish ${slug} --run. Para un marcador que el usuario mantiene tal como está, la aprobación forzada de execution, dada por el usuario con su motivo, lo exime: finish pasa a listarlo como eximido, hasta que haya otro marcador o cambie su fichero.`,
      deferralsUnchecked: (slug) => `La verificación de marcadores de aplazamiento de dev-guardian no se ejecutó: la ejecución no tuvo la base de la funcionalidad, así que un TODO / FIXME / XXX / HACK que este cambio añade no bloquea nada — ${DEV_SPEC} finish ${slug} --run en la rama de la funcionalidad se la da (a través de .specs/guardian.cjs).`,
      deferralsPartial: "La verificación de marcadores de aplazamiento de dev-guardian dejó ficheros cambiados sin leer, o no pudo leer nada del cambio (finish --run muestra su nota, que puede no nombrar ningún fichero): revisa a mano los comentarios TODO / FIXME / XXX / HACK que el cambio añade donde no leyó — ninguno de ellos bloquea.",
      deferralsOutside: (list) => `dev-guardian: marcadores de aplazamiento fuera de los ficheros _Implements:_ de esta funcionalidad — ${list}. Esta verificación se ejecutó en la rama en la que entra la funcionalidad, que ya la contiene, así que leyó desde el commit en que empezó la funcionalidad — un intervalo que también puede contener otro trabajo integrado desde entonces: aquí no bloquean nada — revisa cada uno a mano (nombra justo después de la palabra dónde queda registrado, o quítalo).`,
      blocker: (name, text) => `la verificación del proyecto '${name}' falló — ${text}.`,
      more: (n) => `+${n} más`,
      fixHint: (slug, at) => `Corrige el/los finding(s) y vuelve a ejecutar la verificación: ${DEV_SPEC} finish ${slug} --run. Un secreto que guarda un commit se corrige rotándolo (como dice el finding de dev-guardian): borrarlo del fichero lo deja en el historial. ${at ? `Con --fail-on ${at}, dev-guardian 3.21 lee una aceptación que este cambio añade como un finding propio — una supresión en la propia línea con un motivo es un medium suppressed-finding-added, una entrada en .gitleaksignore o en .guardianignore un medium scanner-config-changed —: una aceptación cuenta cuando ya está en la base (como dice dev-guardian). Así que un finding que el usuario mantiene se acepta en la rama base, que luego entra aquí por merge (código que la base ya contiene), o se mantiene con la aprobación forzada de execution, dada por el usuario con su motivo, que exime lo que esta ejecución encontró si el escaneo fue completo (finish lo lista como eximido; otra ejecución que falle, o un cambio en el código, vuelve a preguntar), y su aceptación llega a la base con el merge — nunca con \`baseline update\`, que acepta todos los findings actuales, incluidos los de esta funcionalidad. Un marcador de aplazamiento (deferral-added): nombra justo después de la palabra dónde queda registrado — TODO(T-<n>) para uno de los ID de prueba de esta funcionalidad, TODO(#<issue>) para una issue (el id no se comprueba) — o quítalo.` : `Para aceptar UN finding revisado, el usuario lo suprime en la propia línea con un motivo (nosemgrep: <regla> -- <motivo>, # nosec <id>  # <motivo>); un secreto en texto plano que el repositorio guarda a propósito (un fichero que git-crypt descifra en el árbol de trabajo, por ejemplo): una entrada en .gitleaksignore; un bundle generado: su ruta en .guardianignore — nunca con \`baseline update\`, que acepta todos los findings actuales, incluidos los de esta funcionalidad.`} Un finding de integridad de las pruebas (una prueba debilitada o eliminada) no admite supresión en la propia línea: restaura la prueba, o el usuario decide — con --fail-on medium, una poda aprobada bloquea, como está previsto. Nunca fuerces el finish sin el usuario.`,
      baselineHint: "Sin baseline: el usuario registra una en el commit base, antes del código de esta funcionalidad (en un checkout de la rama base: node .specs/guardian.cjs baseline update --project . allí, y luego commit de .guardian/baseline.json) — registrada aquí, aceptaría también los findings de esta funcionalidad.",
      incompleteHint: "Instala el escáner que falta (el /guardian-init de dev-guardian), o — sin red, cuando Semgrep no pudo obtener sus reglas — añade --local-only al comando de la verificación; la verificación sigue fallida hasta que pase o el usuario la cambie.",
      gap: {
        missingTool: (tools) => `Instala ${tools} (el /guardian-init de dev-guardian instala sus escáneres).`,
        noLockfile: (tools) => `${tools} no encontró ningún lockfile — haz commit de uno (package-lock.json, yarn.lock, poetry.lock…) para que se puedan leer las dependencias.`,
        partialParse: (tools) => `${tools} solo leyó en parte algunos ficheros — corrígelos, o el usuario lo acepta fichero a fichero (el --accept-partial-parse <ruta> de dev-guardian en el comando de la verificación).`,
        timeout: (tools) => `${tools} agotó el tiempo en algunos ficheros — sube semgrep.timeout en .guardian/scan.yml o, cuando el usuario haya revisado un fichero, añádelo allí a semgrep.accept_timeouts (el gate pasa entonces sin analizarlo); haz commit de .guardian/scan.yml.`,
        timeoutChanged: (tools) => `${tools} agotó el tiempo en un fichero que .guardian/scan.yml acepta, pero el fichero cambió desde que se aceptó, así que la aceptación ya no lo cubre — revisa el cambio a mano como si ningún escáner lo hubiera leído, o sube semgrep.timeout.`,
        pathTooLong: "Hay una ruta demasiado larga para este sistema — activa las rutas largas (Windows) o acórtala.",
        remedy: (tool, r) => `${tool}: ${r}`,
        other: (tool) => `${tool} no se ejecutó por completo — el informe de dev-guardian dice por qué.`,
        tail: "La verificación sigue fallida hasta que pase o el usuario la cambie.",
      },
      configHint: (slug) => `Corrígelo y vuelve a ejecutar la verificación: ${DEV_SPEC} finish ${slug} --run.`,
      mcpRun: (name, cmd, slug) => `La verificación '${name}' ejecuta el escaneo de dev-guardian (minutos). En Claude Code ejecuta ${DEV_SPEC} finish ${slug} --run (Bash con timeout 600000, o en segundo plano): ejecuta la verificación y registra su informe por sí solo. En otros clientes, ejecuta \`${cmd}\` desde la raíz del proyecto (dev-guardian 3.3+: añade --compact para un informe corto) y regístralo con spec_finish {evidence: [{name: "${name}", command, exitCode, summary: las últimas líneas de su stderr, report: el JSON de su stdout}]} — una ejecución que pasa necesita su informe. dev-guardian solo busca sus findings por debajo del gate (una prueba debilitada, una supresión añadida) en una ejecución con la base de la funcionalidad, que solo ${DEV_SPEC} finish ${slug} --run entrega a su launcher: una ejecución registrada así no nombra ninguno, ni ningún marcador de aplazamiento.`,
      launcherChanged: `.specs/guardian.cjs no es el lanzador que escribe dev-spec-driven (editado, sustituido o un enlace), así que el gate no lo ejecuta — ${DEV_SPEC} init --guardian lo vuelve a escribir (si lo escribió un dev-spec más reciente, actualiza dev-spec en su lugar)`,
      launcherRefreshed: ".specs/guardian.cjs sustituido por el lanzador de esta versión (era el de una versión anterior).",
      notRun: (name, why) => `la verificación del proyecto '${name}' no se ejecutó — ${why}. No se registró nada.`,
      reportMismatch: (exit, reported, blocking) => `el informe de dev-guardian contradice el exit code ${exit}` + (reported != null ? ` (el informe dice exit ${reported})` : "") + (blocking ? ` — lista ${blocking} finding(s) que bloquean` : "") + `; registra la ejecución tal como fue (o deja que finish --run la registre) — no se registró nada`,
      reportMissing: "una ejecución del gate de dev-guardian que pasa necesita su informe JSON — `report`: el stdout de la ejecución (dev-guardian 3.3+: añade --compact para uno corto) — o deja que finish --run la registre; no se registró nada",
      upgradeLauncher: (state) => `.specs/guardian.cjs ${state === "missing" ? "no existe" : state === "outdated" ? "es el lanzador de una versión anterior" : "no es el lanzador que escribe dev-spec-driven"} — ${DEV_SPEC} upgrade --apply (o init --guardian) escribe el de esta versión.`,
      migLauncher: ".specs/guardian.cjs — el lanzador de esta versión (el gate de dev-guardian)",
      budget: (pct, limit, over, n) => `Código duplicado: ${pct}% de las líneas de código leídas — el presupuesto de dev-guardian (.guardian/budgets.yml quality.duplication_pct) es ${limit}%: ${over ? "POR ENCIMA del presupuesto" : "dentro de él"}. (dev-spec cuenta ventanas de ${n} líneas de código; dev-guardian mide con jscpd — cercanos, no idénticos.)`,
      finishBudget: (pct, limit) => `; el proyecto en su conjunto está por encima del presupuesto de duplicación de dev-guardian — el ${pct}% de sus líneas de código se repite (presupuesto ${limit}%, .guardian/budgets.yml; la medida de dev-spec, cercana a la de jscpd pero no idéntica)`,
    },
    projectChecks: {
      badInput: 'checks debe ser un objeto nombre → comando (p. ej. {"test": "npm test"}); un comando vacío elimina esa verificación.',
      badName: (k) => `nombre de verificación no válido '${k}' — letras, dígitos y . _ : - (hasta 40 caracteres, empezando por una letra o un dígito).`,
      badCommand: (k) => `el comando de la verificación '${k}' debe ser una línea de texto (hasta 500 caracteres) — o vacío para eliminar la verificación.`,
      tooMany: (max) => `como máximo ${max} verificaciones del proyecto.`,
      badStored: (rel) => `${rel} → meta.checks no es un objeto de nombre → comando (texto) — corrígelo a mano; no se modificará.`,
      initLine: (list) => `Verificaciones del proyecto (meta.checks): ${list}`,
      evidenceNotList: "evidence debe ser una lista de ejecuciones de verificaciones: [{name, command, exitCode, summary}].",
      noChecks: 'no hay verificaciones del proyecto configuradas (roadmap.json meta.checks) — nada que registrar. Defínelas primero: spec_init {checks: {"test": "npm test"}} (CLI: ' + DEV_SPEC + ' init --check test="npm test").',
      evidenceItem: (i, why) => `evidence[${i}]: ${why}`,
      itemNotObject: "cada ejecución debe ser un objeto {name, command, exitCode, summary}",
      unknownCheck: (name, list) => `'${name}' no es una verificación del proyecto — una de: ${list}`,
      needsCommand: "falta el comando que se ejecutó",
      needsExit: "falta su exit code (un entero)",
      status: (i) => ({ "no-run": "ninguna ejecución registrada", failed: `la última ejecución falló (exit ${i.exitCode})`, changed: "la ejecución no es de su comando (o el comando cambió desde entonces)", "before-last-tick": "se ejecutó antes de la última actividad en las tareas", "code-changed": "los ficheros de implementación cambiaron desde la ejecución", unobserved: "la ejecución no fue observada por el harness" })[i.status] || i.status,
      blocker: (list, slug) => `verificaciones del proyecto sin una ejecución correcta desde la última actividad en las tareas: ${list} — ejecútalas: ${DEV_SPEC} finish ${slug} --run (o registra las ejecuciones con spec_finish {evidence})`,
      doctorWarn: (list, slug) => `todas las tareas están hechas, pero hay verificaciones del proyecto sin una ejecución correcta desde la última actividad en las tareas: ${list} — spec_finish rechaza hasta que pasen (${DEV_SPEC} finish ${slug} --run), salvo que la aprobación forzada de execution, dada por el usuario, ya exima la ejecución fallida: volver a ejecutarla le pregunta de nuevo al usuario`,
      doctorOk: (n) => `todas las verificaciones del proyecto (${n}) tienen una ejecución correcta desde la última actividad en las tareas`,
      invalidStored: (list) => `roadmap.json meta.checks: entradas no válidas ignoradas (${list}) — cada una debe ser "nombre": "comando en una línea"`,
      prChecks: "## Verificaciones del proyecto",
      prNoRun: "ninguna ejecución registrada",
      briefDod: (list) => `Ejecuta las verificaciones del proyecto y pon en el informe cada comando, su exit code y las últimas líneas de la salida — nada de lo que pasaba antes de esta tarea puede fallar después: ${list}.`,
      briefDodRed: (list) => `Ejecuta las verificaciones del proyecto y pon en el informe cada comando, su exit code y las últimas líneas de la salida — los únicos fallos permitidos son las nuevas pruebas en rojo de esta tarea; todo lo que pasaba antes debe seguir pasando: ${list}.`,
      naFinish: (slug, list) => `Hay verificaciones del proyecto configuradas (${list}): el cierre necesita una ejecución correcta de cada una desde la última actividad en las tareas — ${DEV_SPEC} finish ${slug} --run las ejecuta y las registra (o ejecútalas tú y registra cada una con spec_finish {evidence: [{name, command, exitCode, summary}]}). Una ejecución fallida que la aprobación forzada de execution, dada por el usuario, ya exime no necesita otra: volver a ejecutarla le pregunta de nuevo al usuario.`,
      recorded: (n) => `Registrada(s) ${n} ejecución(es) de verificaciones del proyecto en .state.json → finishChecks.`,
      noneToRun: 'no hay verificaciones del proyecto que ejecutar (roadmap.json meta.checks) — defínelas: ' + DEV_SPEC + ' init --check test="npm test" [--check lint="npm run lint"]',
      badArg: (v) => `--check espera nombre=comando (recibido '${v}') — un comando vacío (nombre=) elimina esa verificación`,
      posixOnWindows: (name, cmd, kinds) => `la verificación del proyecto '${name}' (\`${cmd}\`) usa sintaxis de shell POSIX (${kinds.map((k) => ({ "single-quotes": "comillas simples '…'", variable: "$VARIABLES" })[k] || k).join(", ")}) que cmd.exe — la shell predeterminada de --run en Windows — interpreta de otra forma, a menudo sin fallar. No se ejecutó nada. Vuelve a ejecutar con --shell bash (Git Bash; o define DEV_SPEC_SHELL=bash), con --shell pwsh si es un comando de PowerShell (o pasa el script a PowerShell entre comillas dobles: pwsh -NoProfile -Command "…") — o --shell cmd para ejecutarla en cmd.exe de todos modos.`,
      pwshInPosix: (name, cmd, kinds, shell) => `la verificación del proyecto '${name}' (\`${cmd}\`) pasa a PowerShell un script con ${kinds.map((k) => ({ variable: "$VARIABLES", backtick: "acentos graves (backticks)" })[k] || k).join(" y ")} fuera de comillas simples, pero lo ejecuta una shell POSIX (${shell}), que los expande antes — \`exit $LASTEXITCODE\` queda en un \`exit\` sin código (sale con 0), así que una comprobación que falla podría registrarse como correcta. No se ejecutó nada. En una shell POSIX pon el script entre comillas simples, o ejecuta las verificaciones con --shell pwsh (o define DEV_SPEC_SHELL=pwsh) y escribe solo el PowerShell.`,
    },
    runGate: {
      taskRefused: (cmd, why) => `\`${cmd}\` no dio resultado (${why}) — no se registró nada; la tarea sigue abierta.`,
      checkRefused: (name, cmd, why) => `la verificación del proyecto '${name}' (\`${cmd}\`) no dio resultado (${why}) — no se registró nada; corrígelo y vuelve a ejecutar finish --run.`,
      why: {
        spawn: (shell, code) => `no se pudo iniciar la shell '${shell}': ${code}`,
        signal: (sig) => `lo terminó la señal ${sig}`,
        timeout: (s) => `no terminó dentro del --timeout de ${s} s`,
        buffer: "su salida superó los 64 MB",
        wsl: (text) => `el bash que lo ejecutó es el lanzador de WSL, no una shell de esta máquina: ${text}`,
        shell: (text) => `la shell no pudo iniciarlo: ${text}`,
        error: (code) => `la ejecución no pudo arrancar: ${code}`,
      },
      wslBash: (p) => `--shell ${p} es el lanzador bash.exe de WSL: ejecuta el comando dentro de una distribución Linux (o falla con "execvpe(/bin/bash) failed"), no en una shell de esta máquina — se usa como pediste; una ejecución que WSL no pueda arrancar no se registra. Para una shell de esta máquina usa Git Bash: --shell bash lo encuentra (Git for Windows).`,
      wslExe: (p) => `--shell ${p} es wsl.exe, que no es una shell (rechaza el -c que usa toda ejecución en una shell) — rechazado, no se ejecutó nada. Indica la ruta del bash.exe de WSL para ejecutar dentro de WSL, o --shell bash para Git Bash.`,
      noTests: (cmd, what) => `\`${cmd}\` pasó, pero su salida muestra que no se ejecutó ninguna prueba (${what}) — una ejecución que no prueba nada no demuestra nada (un glob, una ruta o un filtro que no encuentra ninguna prueba). No se registró nada; la tarea sigue pendiente. Corrige el comando _Verify:_ (o la prueba que indica) y luego vuelve a ejecutar done --run.`,
      noGitBash: "--shell bash: no se encontró ningún Git Bash (git --exec-path, %ProgramFiles%\\Git\\bin\\bash.exe, PATH) — un bash.exe en System32 o WindowsApps es el lanzador de WSL, que ejecuta el comando dentro de una distribución Linux, así que nunca se usa. No se ejecutó nada. Instala Git for Windows, o indica en --shell la ruta completa de un bash.exe.",
    },
    gitLog: {
      head: (slug, n, citing, truncated) => `Commits: ${slug} — ${n} commit(s) leído(s)${truncated ? " (la ventana está llena: los commits más antiguos no se leyeron — --max N)" : ""}, ${citing} citan sus tareas`,
      taskLine: (n, text, done, list) => `  ${done ? "[x]" : "[ ]"} #${n} ${text} — ${list}`,
      commitRef: (short, subject, via) => `${short} ${subject} (${via})`,
      more: (n) => `+${n} más`,
      noCommit: "ningún commit la cita",
      implFirst: (n, tests, taskC, testC, files) => `red-first: el primer commit de la tarea ${n} (pone ${tests} en verde) es ${taskC}, anterior a cualquier commit que toque un fichero de prueba que nombre ${tests} (${files} — el primero en ${testC}): la implementación llegó antes que su prueba.`,
      testNotCommitted: (n, tests, taskC, files) => `red-first: la tarea ${n} (pone ${tests} en verde) tiene commit (${taskC}), pero ningún commit leído toca un fichero de prueba que nombre ${tests} (${files}) — haz primero el commit de la prueba.`,
      redFirstStatus: (n, tests, status) => `red-first: tarea ${n} (${tests}) — ` + ({ ok: "la prueba tuvo commit primero ✓", "no-test-file": "ningún fichero de prueba la nombra aún (nada que comparar)", "no-task-commit": "ningún commit cita aún la tarea", "outside-window": "no se puede saber: la ventana del log está llena (--max N)" })[status],
      conventions: (slug) => `Ningún commit cita una tarea de '${slug}'. Convenciones: nombra la función y la tarea — "Part of .specs/${slug}/ task #N." (lo que escribe /executeTask commit) — o los IDs que cubre: "Makes T-01 green", US-1.AC-2.`,
      noGit: "git no está disponible aquí, o esto no es un repositorio git con commits — dev-spec log lee `git log`. O pasa un log por la entrada estándar: git log --name-only --relative | " + DEV_SPEC + " log <función> -",
    },

    stopGate: {
      // no bare verb or participle — "verifiqué", "terminé", "implementada" alone claimed "Verifiqué el archivo…", "Terminé
      // de leer…", "La función está implementada en src/pay.ts" (STOP_ES_* above, common.js stopLineClaim).
      claims: [
        // "La tarea está terminada.", "Fue implementado y probado." — the clause ends there…
        String.raw`(?:está|están|esta|quedó|quedaron|fue|fueron|ya\s+está|ya\s+están)\s+(?:todo\s+|totalmente\s+|ahora\s+)?${STOP_ES_DONE}${STOP_ES_CHAIN}${STOP_ES_END}`,
        // …or the work is its subject ("la funcionalidad está terminada y publicada"), or "está todo hecho"
        String.raw`(?:todo|tareas?|funcionalidad|funci[óo]n|historias?|implementaci[óo]n|correcci[óo]n|cambios|trabajo|bugfix)\s+(?:(?:ya|ahora)\s+)?(?:está|están|quedó|quedaron|fue|fueron)\s+(?:todo\s+|totalmente\s+|ahora\s+)?${STOP_ES_DONE}${STOP_ES_NOT_WHERE}`,
        String.raw`(?:está|están|quedó|ya\s+está)\s+todo\s+${STOP_ES_DONE}${STOP_ES_NOT_WHERE}`,
        // "La tarea 3 se ha completado.", "Se han implementado todos los cambios.", "He terminado la tarea." — not "He verificado que…"
        String.raw`(?:se\s+)?(?:ha|han|he|hemos)\s+(?:ya\s+)?(?:sido\s+)?${STOP_ES_DONE}${STOP_ES_CHAIN}(?:\s+${STOP_ES_WORK}|${STOP_ES_END1})`,
        String.raw`tareas?\s+#?\d+(?:\s*(?:,|y|[-–]|a)\s*#?\d+)*\s+(?:(?:est[áa]|est[áa]n|fue|fueron|quedó|quedaron)\s+)?(?:hech[oa]s?|terminad[oa]s?|completad[oa]s?|implementad[oa]s?|verificad[oa]s?)`,
        String.raw`todas\s+las\s+(?:\d+\s+)?tareas\s+(?:(?:est[áa]n|fueron|quedaron|ya)\s+)*(?:hechas|terminadas|completadas|implementadas|verificadas|finalizadas|listas)`,
        // "Hecho.", "✅ Listo", "Implementado y verificado." — "Listo, aquí tienes el resumen." claims no task (common.js)
        stopLineClaim(String.raw`(?:todo\s+)?(?:hech[oa]|list[oa]|terminad[oa]|completad[oa]|implementad[oa]|verificad[oa]|finalizad[oa])${STOP_ES_CHAIN}`, STOP_ES_TESTED,
          String.raw`(?:${STOP_ES_WORK}|(?<=implementad[oa]s?\s+)(?:el|la|los|las|un|una)(?![\p{L}\p{N}_]))`),
        // "Tarea terminada.", "Trabajo terminado —" (ending its clause)
        String.raw`(?:funcionalidad|funci[óo]n|historia|tarea|implementaci[óo]n|correcci[óo]n|bugfix|refactor|migraci[óo]n|trabajo)\s+(?:ya\s+)?(?:hech[oa]|terminad[oa]|completad[oa]|complet[oa]|implementad[oa]|verificad[oa]|finalizad[oa]|list[oa])${STOP_ES_END}`,
        String.raw`todo\s+(?:hecho|listo|terminado|verificado|implementado|probado|en\s+verde|funciona)`,
        String.raw`(?:todas\s+las\s+(?:\d+\s+)?|las\s+)?(?:pruebas|tests?)\s+(?:(?:ya|ahora|todas)\s+)*(?:pasan|pasaron|pasa|pasó|est[áa]n\s+pasando|est[áa]n\s+en\s+verde|en\s+verde)`,
        String.raw`ya\s+funciona`,
        // first person: "Implementé la tarea 3", "Terminé." — not "Verifiqué el archivo", "Terminé de leer…"
        String.raw`${STOP_ES_I}(?:\s+(?:ya|también))?(?:\s*(?:,|y)\s*${STOP_ES_I})*(?:\s+${STOP_ES_WORK}|${STOP_ES_END1})`,
        // …and "implementé" builds the work whatever its object ("Implementé la lógica de reintentos") — not "…que" / "…cómo"
        String.raw`(?:implementé|implementamos)(?=\s+(?!(?:que|si|c[óo]mo|porque|donde|cuando|cu[áa]l)(?![\p{L}\p{N}_]))[\p{L}\p{N}_])`,
        // "Listo para el merge" (it claimed nothing)
        String.raw`list[oa]s?\s+para\s+(?:(?:el|la|un|una|hacer|hacer\s+el)\s+)?(?:merge|fusionar|integrar|integraci[óo]n|entrega|entregar|release|lanzamiento|despliegue|desplegar|producci[óo]n|revisi[óo]n|review|pr|pull\s+request)`,
      ],
      // the words every claim above holds at least one of (see en.js).
      triggers: [String.raw`${STOP_ES_DONE}|${STOP_ES_I}|probad[oa]s?|verdes?|funciona|pasan|pasaron|pasa|pasó|pasando`],
      negators: ["no", "nunca", "ni", "nada", "sin", "falta", "faltan", "ser", "cuando", "después", "antes", "si", "hasta", "voy", "vamos", "debo", "debe",
        "deben", "necesita", "necesitan", "tengo", "tenemos", "hay", "casi", "parcialmente", "pueda", "puedan", "aún", "todavía"],
      admissions: [
        [String.raw`(?:no|nunca)\s+(?:(?:fue|fueron|está|están|ha|han|sido|se|todavía|aún)\s+){0,2}(?:(?:verificad[oa]s?|probad[oa]s?)(?!${STOP_NONE_OF})|ejecutad[oa]s?(?!${STOP_RUN_LABEL}${STOP_NONE_OF}))`, String.raw`(?:no|nunca)\s+(?:(?:fue|fueron|está|están|ha|han|sido|se|todavía|aún)\s+){0,2}(?:verificad|probad|ejecutad)`],
        // (1.53) …a label that says nothing is in it claims the opposite: "Sin verificar: nada", "nada quedó sin verificar" (see en.js)
        [String.raw`(?<!${STOP_ES_NOTHING})(?:sin\s+verificar|sin\s+evidencia|sin\s+verificación)(?!${STOP_NONE_OF}|${STOP_ZERO_OF})|(?:sin\s+verificar|sin\s+evidencia|sin\s+verificación)(?=${STOP_EXCEPT})`, String.raw`sin\s+(?:verificar|evidencia|verificación)`],
        String.raw`[1-9]\d*\s+(?:pruebas?\s+|tests?\s+)?(?:fallan|fallaron|fallando|fallos?)`,
        [String.raw`(?:pruebas|tests?)\s+(?:(?:todavía|aún|están)\s+)*(?:fallan|fallaron|fallando(?!${STOP_NONE_OF}))`, String.raw`(?:pruebas|tests?)\s+(?:(?:todavía|aún|están)\s+)*falla`],
        // …in the first person (1.49): see pt.js (one blank after the "no" too)
        [String.raw`(?:no|nunca)${STOP_ES_BEFORE} (?:l[oa]s?\s+(?:probé|verifiqué|he\s+(?:probado|verificado))|(?:probé|he\s+probado)(?!${STOP_NONE})${STOP_ES_OF}|(?:verifiqué|he\s+verificado)(?!${STOP_NONE})(?:${STOP_ES_SEEN}|${STOP_ES_THING}|${STOP_ES_INSTEAD})|(?:probé|he\s+probado)(?=\s+(?:el|l[oa]s?|est[ae]s?|en|ning[uú]n[oa]?\s+de)(?=[\s.,;:!?)*]|$)))${STOP_ES_ONLY}`, String.raw`(?:no|nunca) (?:l[oa]s?\s+)?(?:probé|verifiqué|he\s+(?:probado|verificado))`],
        String.raw`(?:no|nunca) (?:ejecuté|corrí|he\s+(?:ejecutado|corrido))[^\S\n]+(?:(?:todavía|aún)\s+)?(?:${STOP_ES_CHECK}|nada(?:\s+de\s+est[oa]|${STOP_ES_END}))${STOP_ES_ONLY}`,
        String.raw`no (?:pude|puedo|he\s+podido)\s+(?:ejecutar|correr)\s+${STOP_ES_CHECK}${STOP_ES_STILL}`,
      ],
      fixed: ["corregí", "corregimos", "corregido", "corregida", "corregidos", "corregidas", "arreglé", "arreglamos", "arreglado", "arreglada", "arreglados", "arregladas",
        "resolví", "resolvimos", "resuelto", "resuelta", "resueltos", "resueltas", "anteriormente"],
      zeroes: [String.raw`0|cero|ning[uú]n(?:[oa]s?)?(?:\s+de\s+l[oa]s)?`],
      passNow: [String.raw`ahora\s+(?:pasan|pasa|est[áa]n\s+en\s+verde|est[áa]\s+en\s+verde)`],
      head: "dev-spec — gate de evidencia: tu último mensaje dice que el trabajo está hecho o verificado, pero hay tareas marcadas sin evidencia de verificación:",
      headSuite: "dev-spec — gate de evidencia: tu último mensaje dice que el trabajo está hecho o verificado, pero las verificaciones del proyecto no tienen una ejecución correcta desde la última actividad en las tareas:",
      taskLine: (slug, list) => `  - ${slug}: ${list}`,
      suiteLine: (slug, list) => `  - ${slug}: verificaciones del proyecto sin una ejecución correcta desde la última actividad en las tareas: ${list}`,
      more: (n) => `+${n} más`,
      todoTasks: (slug, n, file = "tasks.md") => `Registra la evidencia antes de afirmarlo: lee el comando _Verify:_ de cada tarea listada en .specs/${slug}/${file} (primero la tarea ${n}) — una tarea con varios: todos ellos, en UNA sola ejecución unidos con \` && \` —, ejecútalo sobre el código final solo si es seguro hacerlo y registra esa ejecución (el comando tal como está escrito) con spec_complete_task {name, number, evidence: {command, exitCode, summary}} después de que vuelvan todas las revisiones.`,
      todoSuite: (slug) => `Las verificaciones del proyecto de ${slug} no tienen ninguna ejecución que pase: léelas en .specs/roadmap.json (meta.checks), ejecútalas solo si es seguro hacerlo y registra las ejecuciones con spec_finish {evidence} después de que vuelvan todas las revisiones.`,
      plainly: "O di claramente cuáles de ellas no están verificadas.",
      implementer: {
        head: (n, slug) => `dev-spec — gate de evidencia: informas la tarea ${n} de '${slug}' como DONE, pero`,
        noReport: (file) => `su informe (${file}) no existe.`,
        noRun: (file, cmds) => `su informe (${file}) no muestra la ejecución del _Verify:_ — el comando exacto y su exit code: ${cmds}.`,
        notPassing: (file, cmds) => `su informe (${file}) no muestra ninguna ejecución correcta (exit 0) de ${cmds} — el _Verify:_ de una tarea DONE debe pasar.`,
        notFailing: (file, cmds) => `su informe (${file}) no muestra ninguna ejecución que falle (un exit code distinto de cero) de ${cmds} — la tarea tiene _Expect: fail_: su prueba es la ejecución en rojo.`,
        lastNotPassing: (file, cmds) => `su informe (${file}) termina en una ejecución que falla de ${cmds} — la última ejecución suya que muestra el informe sale con un exit code distinto de cero; el _Verify:_ de una tarea DONE debe pasar con el código final.`,
        lastNotFailing: (file, cmds) => `su informe (${file}) termina en una ejecución correcta de ${cmds} — la tarea tiene _Expect: fail_: la última ejecución suya que muestra el informe debe ser la roja (un exit code distinto de cero).`,
        todo: "Ejecuta el comando sobre el código final y pon en el informe el comando, su exit code y las últimas líneas de su salida — o informa BLOCKED / NEEDS_CONTEXT si no puede pasar. (Evidencia antes que afirmaciones: el controlador solo marca la tarea con esa ejecución.)",
      },
      simplifier: {
        head: (slug) => `dev-spec — gate de evidencia: informas la pasada de simplificación de '${slug}' como DONE, pero`,
        noReport: (file) => `su informe (${file}) no existe.`,
        noFinal: (file) => `su informe (${file}) no tiene una sección "## Final runs" con ejecuciones — la última sección, una línea por ejecución: - \`<comando>\` → exit <código>.`,
        noRun: (file, cmds) => `la sección "## Final runs" de su informe (${file}) no muestra estas ejecuciones con su exit code: ${cmds} — todas las verificaciones del proyecto deben estar, una línea por ejecución: - \`<comando>\` → exit <código>.`,
        notPassing: (file, cmds) => `las ejecuciones finales de su informe (${file}) fallan: ${cmds} — una simplificación debe dejar todas las ejecuciones en verde.`,
        todo: "Ejecuta las verificaciones del proyecto (o la batería de pruebas completa) y el _Verify:_ de las tareas cambiadas sobre el código final y ponlos al final del informe, en \"## Final runs\", una línea cada uno (- `<comando>` → exit <código>, luego las últimas líneas de la salida) — o revierte el cambio que hizo fallar una ejecución, o informa BLOCKED. (\"Comportamiento sin cambios\" es una afirmación: las ejecuciones son su prueba.)",
      },
      allow: {
        off: () => "gate de evidencia: desactivado (roadmap.json meta.stopCheck: false) — nada comprobado.",
        "stop-hook-active": () => "gate de evidencia: este fin de turno ya se devolvió una vez (stop_hook_active) — permitido.",
        "no-specs": () => "gate de evidencia: aquí no hay una .specs/ de dev-spec — nada que comprobar.",
        "no-claim": () => "gate de evidencia: el mensaje no afirma que algo esté terminado ni verificado — permitido.",
        admitted: () => "gate de evidencia: el mensaje dice claramente qué no está verificado (o falla) — permitido.",
        "no-recent": (i) => `gate de evidencia: ninguna función tuvo actividad en las últimas ${i.hours} h (tarea marcada, evidencia registrada o tasks.md editado) — permitido.`,
        verified: (i) => `gate de evidencia: todas las tareas marcadas de las funciones con actividad reciente tienen evidencia correcta (${i.list}) — permitido.`,
        "not-done": () => "gate de evidencia: el subagente informa BLOCKED / NEEDS_CONTEXT — permitido.",
        "no-changes": () => "gate de evidencia: el simplificador informa NO_CHANGES — nada que probar, permitido.",
        "no-report": () => "gate de evidencia: el mensaje no nombra ningún informe de simplificación (.specs/<función>/.execution/simplify-report.md) — permitido.",
        "simplify-ok": (i) => `gate de evidencia: el informe de simplificación de '${i.slug}' termina con sus ejecuciones correctas — permitido.`,
        "no-task": () => "gate de evidencia: el mensaje no nombra ningún informe de tarea (.specs/<función>/.execution/task-N-report.md) — permitido.",
        "nothing-to-verify": (i) => `gate de evidencia: la tarea ${i.n} de '${i.slug}' no tiene un comando _Verify:_ ejecutable — permitido.`,
        "report-ok": (i) => `gate de evidencia: el informe de la tarea ${i.n} de '${i.slug}' muestra la ejecución de su _Verify:_ — permitido.`,
      },
      on: "Gate de evidencia ACTIVADO — un turno que termina diciendo que el trabajo está hecho o verificado se devuelve mientras una función con actividad reciente tenga tareas marcadas sin evidencia de verificación (roadmap.json meta.stopCheck; hooks/stop-hook.js).",
      off: "Gate de evidencia DESACTIVADO — la comprobación de las afirmaciones al final del turno está desactivada (roadmap.json meta.stopCheck: false).",
      badValue: (v) => `--stop-check admite on u off (recibido '${v}').`,
    },
    scopeGuard: {
      on: "Modo guardia SCOPE (alcance) — Write/Edit en un fichero de código fuera de .specs/ pide confirmación salvo que una tarea sin terminar de una función aprobada lo nombre en _Implements:_ (el fichero, su carpeta o un glob; ficheros de prueba exceptuados), y la pide en todo cambio de código mientras ninguna función tenga tareas aprobadas sin terminar (roadmap.json meta.guard: \"scope\"). Los ficheros de prueba se permiten mientras el plan de pruebas de una función sin terminar esté aprobado (la Fase 4 escribe las pruebas que fallan antes del gate de las tareas), y todo fichero de código mientras un spike esté en curso (su prototipo).",
      ask: (file, features, hint, level = "scope") => `dev-spec guard (scope): ${file} no está en el plan — ninguna tarea sin terminar de ${features} lo nombra en _Implements:_. ${hint} (El modo guardia está en ${level} — ${DEV_SPEC} init --guard on permite todo fichero de código mientras haya tareas aprobadas; --guard off lo desactiva.)`,
      hint: {
        "same-folder": (n, slug, ref) => `Añádelo al _Implements:_ de la tarea ${n} (${slug} — misma carpeta que ${ref}) y vuelve a aprobar la fase tasks, o planifica el cambio con /spec-review ${slug} converge (spec_append_tasks).`,
        nearby: (n, slug, ref) => `Añádelo al _Implements:_ de la tarea ${n} (${slug} — planifica ${ref}, cerca) y vuelve a aprobar la fase tasks, o planifica el cambio con /spec-review ${slug} converge (spec_append_tasks).`,
        next: (n, slug) => `Añádelo al _Implements:_ de la tarea ${n} (${slug}, la siguiente tarea sin terminar) y vuelve a aprobar la fase tasks, o planifica el cambio con /spec-review ${slug} converge (spec_append_tasks).`,
      },
    },
    protectedTests: {
      on: `Modo guardia TESTS — el guardia de alcance, más pruebas protegidas: una vez aprobadas las tareas de una función, los ficheros de prueba que existían entonces (y los que una tarea marcada nombra en _Implements:_ o ejecuta en su _Verify:_) quedan protegidos — editar, borrar o mover uno pide confirmación salvo que una tarea que puede empezar ya lo nombre en _Implements:_, y se rechaza con meta.approvalGuard deny. Solo el usuario levanta la protección de uno: ${DEV_SPEC} feature unprotect <función> <fichero> --reason "…".`,
      unguarded: "Las pruebas protegidas se listan en el .state.json de cada función — solo el guardia de aprobaciones (init --approval-guard ask|deny) impide que un agente edite esa lista.",
      whyFile: (slug, day) => `es una de las pruebas protegidas de ${slug}${day ? ` (registrada el ${day})` : ""}`,
      whyFolder: (n, first) => `contiene ${n} prueba(s) protegida(s), p. ej. ${first}`,
      current: (list) => `Las tareas que pueden empezar ya — ${list} — no la nombran en _Implements:_.`,
      noCurrent: "Ninguna tarea que pueda empezar ya la nombra en _Implements:_.",
      reopened: (list) => `Es la prueba planificada de la(s) tarea(s) reabierta(s) ${list} — una tarea reabierta después de marcarla nunca vuelve a desbloquear su prueba planificada: solo cambia con un levantamiento de la protección (abajo).`,
      planHint: (n, slug) => ` Para planificar el cambio, añádela al _Implements:_ de la tarea ${n} (${slug}) y vuelve a aprobar la fase tasks.`,
      ask: (file, why, current, planHint, lift) => `dev-spec guard (tests): ${file} es una prueba protegida — ${why}. ${current} Una tarea que hace pasar una prueba cambia el código, no la prueba: confirma solo si de verdad quieres cambiar esta prueba.${planHint} Para permitirlo en esta función, levanta tú la protección: ${lift}. (El modo guardia está en tests — ${DEV_SPEC} init --guard scope deja de proteger las pruebas.)`,
      deny: (file, why) => `dev-spec guard (tests): rechazado — ${file} es una prueba protegida (${why}), y una prueba protegida solo cambia por decisión del usuario (meta.approvalGuard: deny). No la cambies por otra vía (un comando de shell, un script, git): detente, indica la prueba y por qué la cambiarías, y deja que el usuario decida.`,
      denyUser: (file, cmd) => `dev-spec guard rechazó la edición, por un agente, de la prueba protegida ${file}. Para permitirla tú: ${cmd}`,
      snapshotNote: (n, cap) => `Pruebas protegidas: ${n} fichero(s) de prueba registrado(s) — editar, borrar o mover uno ahora pide confirmación salvo que una tarea que puede empezar ya lo nombre en _Implements:_.` + (cap ? ` Solo se registraron los primeros ${cap} (la lista tiene un límite).` : ""),
      briefDod: (n) => `Pruebas protegidas (meta.guard tests${n ? ` — ${n} fichero(s) en la lista de esta función` : ""}): edita, renombra o borra un fichero de prueba existente solo cuando el _Implements:_ de ESTA tarea lo nombra; pon en verde una prueba roja arreglando el código, nunca la prueba. Si el guardia pide confirmación o lo rechaza, detente e informa NEEDS_CONTEXT nombrando la prueba — nunca lo esquives (un comando de shell, un script, git).`,
      briefDodReopened: (n, slug) => `Pruebas protegidas (meta.guard tests${n ? ` — ${n} fichero(s) en la lista de esta función` : ""}): esta tarea se reabrió después de marcarla, así que no desbloquea ningún fichero de prueba — ni siquiera los que nombra su _Implements:_: una prueba así solo cambia si el usuario levanta la protección (${DEV_SPEC} feature unprotect ${slug} <fichero> --reason "…" — lo ejecuta él); pon en verde una prueba roja arreglando el código, nunca la prueba. Si el guardia pide confirmación o lo rechaza, detente e informa NEEDS_CONTEXT nombrando la prueba — nunca lo esquives (un comando de shell, un script, git).`,
      via: { approval: "la aprobación de las tareas", protect: "feature protect" },
      listNote: (slug, n, day, via, added) => `${slug} — ${n} fichero(s) de prueba protegido(s)` + (day ? ` desde el ${day}${via ? ` (${via})` : ""}` : "") + `; ${added} añadido(s) ahora.`,
      unlifted: (file) => `El levantamiento de la protección de ${file} terminó — vuelve a estar protegida.`,
      truncated: (cap) => `La lista alcanzó su límite (${cap} ficheros): las pruebas que pasan de él no están protegidas.`,
      notEnforced: `El guardia solo lee la lista con el modo guardia tests (${DEV_SPEC} init --guard tests).`,
      lifted: (file, slug, listed) => `Protección de ${file} levantada (${slug}): puede cambiar hasta ${DEV_SPEC} feature protect ${slug} ${file}.` + (listed ? "" : " (No estaba en la lista de pruebas protegidas de la función.)"),
      accepted: (file, slug) => `Aceptado el contenido actual de ${file} (${slug}): el hash registrado pasa a ser este contenido — finish señala un cambio posterior. Ciérrala de nuevo (${DEV_SPEC} finish ${slug} --write): el resumen del merge lista entonces la aceptación y deja de nombrar la prueba como cambiada.`,
      err: {
        fileRequired: `unprotect necesita el fichero de prueba: ${DEV_SPEC} feature unprotect <función> <fichero> --reason "…" (spec_feature {action: "unprotect", file, reason}).`,
        reasonRequired: "unprotect necesita un motivo (una línea, como mucho 500 caracteres): por qué puede cambiar esta prueba protegida.",
        acceptFileRequired: `Aceptar el contenido de una prueba necesita el fichero de prueba: ${DEV_SPEC} feature protect <función> <fichero> --accept --reason "…" (spec_feature {action: "protect", file, accept: true, reason}).`,
        acceptReasonRequired: "Aceptar el contenido de una prueba necesita un motivo (una línea, como mucho 500 caracteres): por qué su contenido actual es el correcto.",
        acceptChangedSincePreview: (file) => `No se aceptó nada: ${file} cambió después de preguntar al usuario si aceptaba su contenido (editado mientras la pregunta esperaba) — su confirmación cubría el contenido que se le mostró. Pregúntale de nuevo.`,
        notATest: (file) => `${file} no es un fichero de prueba (por su nombre o su carpeta) — solo se protegen los ficheros de prueba.`,
        outside: (file) => `${file} está fuera del proyecto.`,
      },
      finishWarn: (slug, list, more) => `Pruebas protegidas de ${slug} cambiadas sin motivo registrado (ninguna tarea las volvió a registrar, ningún levantamiento las cubre): ${list}${more ? ` y ${more} más` : ""} — comprueba que cada cambio es intencionado (una prueba cambiada para pasar es una prueba debilitada); si lo es, acéptalo: ${DEV_SPEC} feature protect ${slug} <fichero> --accept --reason "…".`,
      changed: (file) => `${file} (cambiada)`,
      deleted: (file) => `${file} (borrada)`,
      ignored: (slug, list, more) => `Pruebas protegidas de ${slug}: ${list}${more ? ` y ${more} más` : ""} — están en .state.json, pero no son ficheros de este proyecto por su ruta real (fuera de él, o tras un enlace): nunca se calcula su hash ni se cuentan; elimina esas entradas a mano.`,
      summaryHead: "## Pruebas protegidas",
      summaryLine: (n, k) => `${n} fichero(s) de prueba protegido(s); ${k} cambiado(s) sin motivo registrado.`,
      summaryLift: (file, by, reason) => `- protección levantada: ${file} — por ${by}: "${reason}"`,
      summaryAccept: (file, by, reason) => `- contenido aceptado: ${file} — por ${by}: "${reason}"`,
      doctorMissing: (slug) => `guard tests: ${slug} tiene tareas aprobadas pero ningún registro de pruebas protegidas (sus tareas se aprobaron antes de fijar el modo) — regístralo: ${DEV_SPEC} feature protect ${slug}.`,
      doctorLiftAfterFinish: (slug, files, first) => `guard tests: el levantamiento de la protección de ${files} (${slug}) sigue en vigor después del finish de la función — ${first ? "la prueba queda desprotegida" : "las pruebas quedan desprotegidas"} para todas las funciones: termínalo (${DEV_SPEC} feature protect ${slug} ${first || "<fichero>"}) o acepta su contenido actual (${DEV_SPEC} feature protect ${slug} ${first || "<fichero>"} --accept --reason "…").`,
    },

    // registro de decisiones (decisions.md, spec_decide) y el tipo spike (investigar → decidir).
    decisions: {
      header: (name) => `# Decisiones: ${name}

<!-- Registro de decisiones — solo se añade, se versiona con la spec. spec_decide (dev-spec decide) añade cada entrada:
     D-1, D-2… nunca renumeradas, nunca reescritas. _Affects:_ indica los AC IDs, T-IDs y secciones del diseño que toca
     la decisión; una decisión posterior que reemplace a otra dice _Supersedes: D-n_. Los descubrimientos (hechos
     aprendidos durante el trabajo) usan el mismo registro (_Kind: discovery_). -->
`,
      labels: { context: "Contexto", decision: "Decisión", discovery: "Descubrimiento", lesson: "Lección", consequences: "Consecuencias" },
      kinds: { decision: "decisión", discovery: "descubrimiento", lesson: "lección" },
      titleRequired: "una decisión necesita un título (una línea de texto).",
      decisionRequired: "una decisión necesita su texto — decision: qué se decidió (en un descubrimiento: qué se descubrió; en una lección: la regla).",
      badText: (field) => `${field} debe ser texto.`,
      tooLong: (field, max) => `${field} es demasiado largo (como máximo ${max} caracteres).`,
      badKind: (v) => `kind debe ser decision, discovery o lesson (recibido: ${v}).`,
      // 1.41 el tipo lección: por qué ocurrió un hallazgo confirmado en una revisión (los códigos de la causa siguen en inglés)
      causeRequired: (list) => `una lección necesita su causa — una de ${list}, tal como la dio el agente que escribió el código (nunca una suposición). No se escribió nada.`,
      badCause: (v, list) => `causa desconocida ${v} — la causa de una lección es una de ${list}. No se escribió nada.`,
      lessonOnly: "cause y target pertenecen a una lección (kind: lesson) — una decisión o un descubrimiento no tiene ninguno de los dos. No se escribió nada.",
      badTarget: (v) => `el target ${v} no es una ruta dentro del proyecto (una ruta de red, una ruta absoluta en otro lugar o una salida con .. no indican ninguna; un fichero en la raíz: ./Makefile). No se escribió nada.`,
      targetGone: (rel, cause) => `el target ${rel} no existe — con la causa ${cause}, el target es un fichero que existe (la orientación que estaba mal, el código que se copió). No se escribió nada.`,
      badAffectsChange: (list) => `referencia(s) _Affects:_ desconocida(s): ${list} — un cambio nombra un AC ID que su change.md define, o un título de sección de change.md (Resumen, Criterios de Aceptación, Enfoque, Tareas). No se escribió nada.`,
      badAffects: (list) => `referencia(s) _Affects:_ desconocida(s): ${list} — un AC ID debe estar definido en requirements.md, un T-ID planificado en test-plan.md, un ID EC/NFR/SC escrito en requirements.md; cualquier otra debe ser un título de sección de design.md (bug.md / design.md en un bugfix, spike.md en un spike). No se escribió nada.`,
      badSupersedes: (list) => `_Supersedes:_ debe indicar decisiones que ya están en este registro (D-n): ${list}. No se escribió nada.`,
      unsafeFile: (rel) => `${rel} no es un fichero normal dentro de .specs/ (es un enlace simbólico, o apunta fuera del proyecto) — sustitúyelo primero por un fichero normal. No se escribió nada.`,
      recorded: (id, kind, file) => `${id} (${kind}) registrada en ${file}.`,
      briefHeading: "## Decisiones",
      briefIntro: "Decisiones y descubrimientos (decisions.md) que citan los criterios o pruebas de esta tarea — respétalos:",
      briefOmitted: (list) => `…y ${list} — ver decisions.md.`,
      briefLessonsHeading: "## Lecciones de las revisiones de esta funcionalidad",
      briefLessonsIntro: "Hallazgos confirmados de tareas anteriores y por qué ocurrieron (decisions.md) — no los repitas:",
      // spec_finish: las lecciones abiertas — la ÚNICA pregunta del cierre (commands/spec-finish.md), nunca un bloqueo
      finishOpen: (ids, slug) => `${ids.length} lección(es) a la espera de la decisión del usuario (${ids.join(", ")}): propón todos los cambios en UNA sola pregunta, edita cada fichero una sola vez y luego ciérralas con una decisión que las reemplace (spec_decide {name: "${slug}", title: "Lecciones de ${slug}: modificado …", decision: "<por lección: aplicada → destino, o rechazada → motivo>", supersedes: [${ids.map((x) => JSON.stringify(x)).join(", ")}]} · ${DEV_SPEC} decide ${slug} --title "Lecciones de ${slug}: modificado …" --decision "<por lección: aplicada → destino, o rechazada → motivo>" --supersedes ${ids.join(",")}).`,
      supersedesNote: (list) => `reemplaza ${list}`,
      prHeading: "## Decisiones",
      catalogLine: (n, list) => `Decisiones (${n}): ${list}`,
      superseded: "reemplazada",
      affectsApproved: (list, slug, phases) => `decisiones registradas después de una aprobación tocan la spec aprobada: ${list} — revisa lo que cambian (spec_impact ${slug} --phase ${phases}), actualiza la spec y vuelve a aprobar.`,
      affectsApprovedEntry: (id, refs, file, day) => `${id} (${refs}) después de aprobarse ${file} (${day})`,
      phantomDoctor: (list) => `referencias _Affects:_ en decisions.md que no corresponden a nada en esta función: ${list} — una errata, o un criterio / prueba / sección eliminado desde entonces.`,
      phantom: (id, ref) => `${id} _Affects:_ ${ref} — no corresponde a nada en esta función (una errata, o un criterio / prueba / sección eliminado desde entonces)`,
      cliRecorded: (id, title, file) => `✎ ${id} — ${title}  (${file})`,
    },
    spike: {
      kind: "spike",
      kicker: "Spike (investigación)",
      report: (a) => `# Spike: ${a.name}

<!-- Spike (investigar → decidir): una investigación con tiempo acotado (timebox) que termina en una DECISIÓN, no en código de producción.
     El código de prototipo vive FUERA de .specs/ (una carpeta de borrador o una rama) — enlázalo en Evidencia.
     spec_doctor falla mientras la "Decisión" no esté escrita y avisa cuando pasa la fecha del timebox sin ella.
     Indica el resultado en su propia línea: _Outcome: go_ · _Outcome: no-go_ · _Outcome: pivot_ -->

## Pregunta
${a.question || "> **TODO** — la única pregunta que responde este spike (¿qué respuesta cambiaría el plan?)."}

## Timebox (plazo)
${a.until ? `**Hasta:** ${a.until}${a.raw && a.raw !== a.until ? ` (${a.raw})` : ""}` : "> **TODO** — la fecha de fin (AAAA-MM-DD) o el límite de esfuerzo. Cuando termine, decide con la evidencia que tengas."}

## Opciones consideradas
- [opción A — qué es, cuánto costaría]
- [opción B]

## Evidencia
<!-- Enlaces, mediciones, prototipos (el código queda fuera de la spec — enlázalo aquí), qué se probó y qué pasó. -->
- [enlace / medición / prototipo — y qué mostró]

## Decisión
> **TODO** — go / no-go / pivot (seguir / no seguir / cambiar de rumbo) y por qué: la evidencia que lo decidió.

_Outcome: [go | no-go | pivot]_

## Seguimiento
- [go: la función a especificar (spec_create) · no-go: por qué se descartó · pivot: la nueva pregunta]
`,
      tasks: (name) => `# Tareas: ${name}

<!-- Un spike no tiene gates de requisitos / diseño: pregunta → investigar → decidir. El código de prototipo vive FUERA
     de .specs/ — enlázalo en spike.md → Evidencia. Cuando termine el timebox, decide con lo que tengas. -->

## Fase: Investigación
- [ ] 1. [shared] Afinar la pregunta y fijar el timebox en spike.md (¿qué respuesta cambiaría el plan?)
- [ ] 2. [shared] Listar las opciones consideradas en spike.md → Opciones consideradas
- [ ] 3. [shared] Reunir la evidencia — prototipos (fuera de .specs/), mediciones, enlaces — en spike.md → Evidencia
- [ ] 4. [shared] Registrar la decisión (go / no-go / pivot) y su justificación en spike.md → Decisión; regístrala con spec_decide
**Checkpoint:** la pregunta tiene una respuesta respaldada por evidencia.
`,
      badTimebox: (v) => `timebox debe ser una fecha de fin (AAAA-MM-DD) o una duración desde hoy (p. ej. 3d, 2w, 8h) — recibido: ${v}.`,
      spikeOnly: (arg) => `${arg} solo se aplica a un spike (kind: "spike").`,
      spikeOnlyCli: (flag) => `${flag} solo se aplica a un spike — créalo como spike: ${DEV_SPEC} spike "<nombre>" ${flag} "…" (o --kind spike).`,
      tracksIgnored: (list) => `Un spike es solo core — tracks ignorados (${list}); dáselos a la función que especifiques tras un 'go'.`,
      noTracks: (slug) => `'${slug}' es un spike — no tiene tracks. Tras un 'go', especifica la función real con sus tracks (spec_create).`,
      noGate: (phase, slug) => `'${slug}' es un spike: no tiene gate de ${phase} — sigue pregunta → investigar → decidir. Registra la decisión en spike.md → Decisión (spec_decide la registra en el log); spec_finish lo cierra.`,
      doctor: {
        missing: "falta spike.md — ahí viven la pregunta, la evidencia y la decisión de un spike.",
        questionOk: "la pregunta está escrita",
        questionMissing: "spike.md → Pregunta sigue siendo la plantilla — escribe la única pregunta que responde este spike.",
        decisionOk: (o) => `decisión registrada (_Outcome: ${o}_)`,
        decisionMissing: "spike.md → Decisión aún no está escrita (go / no-go / pivot + justificación) — el spike no termina hasta que lo esté.",
        outcomeMissing: "la decisión está escrita pero su resultado no está indicado — añade una línea _Outcome: go_, _Outcome: no-go_ o _Outcome: pivot_.",
        timeboxOk: (d) => `timebox hasta ${d}`,
        timeboxPassed: (d) => `el timebox terminó el ${d} y no hay decisión registrada — decide con la evidencia que tienes (go / no-go / pivot), o amplía el timebox a propósito.`,
        timeboxUnset: "sin timebox — escribe una fecha de fin (AAAA-MM-DD) en spike.md → Timebox.",
        timeboxNoDate: "el timebox no tiene fecha de fin (AAAA-MM-DD) — no se puede comprobar cuándo se agota.",
        timeboxDecided: "decidido — el timebox está cerrado",
      },
      next: {
        missing: (slug) => `falta spike.md — vuelve a crearlo: ${DEV_SPEC} spike "${slug}" (solo crea: lo que existe se mantiene).`,
        fillQuestion: (slug) => `Escribe la pregunta que responde este spike (y su timebox) en spike.md → Pregunta / Timebox — /spec-spike ${slug}.`,
        investigate: (n, text, slug) => `Investiga — tarea #${n}: ${text}. El código de prototipo queda fuera de .specs/ (enlázalo en spike.md → Evidencia); márcala: ${DEV_SPEC} done ${slug} ${n}.`,
        decide: (slug) => `Registra la decisión en spike.md → Decisión — go / no-go / pivot, la justificación y su línea _Outcome:_ — y regístrala en el log: /spec-change ${slug} decide (spec_decide).`,
        outcome: (slug) => `Indica el resultado en spike.md → Decisión: una línea _Outcome: go_, _Outcome: no-go_ o _Outcome: pivot_ (/spec-spike ${slug}).`,
        timeboxPassed: (d) => `El timebox terminó el ${d}: decide con la evidencia que tienes.`,
        goCreateFirst: (slug, name, summary) => `Decisión: go. Especifica la función real — spec_create {name: "${name}", summary: ${JSON.stringify(summary)}} (${DEV_SPEC} create "${name}" --summary ${JSON.stringify(summary)}) — y luego archiva el spike: /feature archive ${slug}.`,
        goArchiveFirst: (slug, name, summary) => `Decisión: go. Archiva primero el spike — /feature archive ${slug} (libera el nombre) — y luego especifica la función real: spec_create {name: "${name}", summary: ${JSON.stringify(summary)}} (${DEV_SPEC} create "${name}" --summary ${JSON.stringify(summary)}).`,
        noGo: (slug, reason) => `Decisión: no-go${reason ? ` — ${reason}` : ""}. Archiva el spike con su motivo (queda en spike.md → Decisión): /feature archive ${slug}.`,
        pivot: (slug, reason) => `Decisión: pivot${reason ? ` — ${reason}` : ""}. Empieza un nuevo spike para la nueva dirección (${DEV_SPEC} spike "<nueva pregunta>") — o especifica la función si la respuesta ya está clara — y luego archiva este: /feature archive ${slug}.`,
      },
      finish: {
        ready: (slug) => `el spike '${slug}' está listo para cerrar — su decisión está registrada. Actúa en consecuencia (spec_next_action dice cómo).`,
        notReady: (slug) => `el spike '${slug}' aún no está listo para cerrar:`,
        missing: "falta spike.md",
        decisionBlocker: "spike.md → Decisión aún no está escrita (go / no-go / pivot + justificación)",
        prQuestion: "## Pregunta",
        prDecision: (o) => `## Decisión${o ? ` — ${o}` : ""}`,
        prEvidence: "## Evidencia",
        prOptions: "## Opciones consideradas",
        prFollowUp: "## Seguimiento",
        checks: ["La decisión se ha compartido con las personas a las que afecta.", "El código de prototipo queda fuera de la rama principal — la función real reescribe lo que aproveche en sus propias tareas."],
      },
      roadmapTimebox: (d) => `spike: el timebox terminó el ${d} sin decisión`,
      catalogQuestion: (q) => `Pregunta: ${q}`,
      catalogOutcome: (o) => `Decisión: ${o}`,
      catalogPending: "Decisión: pendiente",
      exportSection: "Spike",
      cliQuestion: (q) => `  pregunta: ${q}`,
      cliUntil: (d) => `  timebox: hasta ${d}`,
    },

    flow: {
      required: (slug, known) => `falta el flujo — uno de: ${known} (spec_feature {action: "flow", name: "${slug}", flow}; CLI: ${DEV_SPEC} feature flow ${slug} <flow>).`,
      kindRefused: (slug, kind) => `'${slug}' es un ${kind}: sigue su propio orden de fases fijo — el flujo solo se aplica a funciones.`,
      kindIgnored: (kind) => `flujo ignorado: un ${kind} sigue su propio orden de fases fijo (el flujo solo se aplica a funciones).`,
      kept: (slug, cur, asked) => `flujo mantenido: '${slug}' sigue ${cur} (pedido: ${asked}) — cámbialo con spec_feature {action: "flow"} (CLI: ${DEV_SPEC} feature flow ${slug} ${asked}).`,
      set: (slug, flow, prev, order) => `'${slug}' sigue ahora el flujo ${flow} (antes: ${prev}) — orden de fases: ${order}.`,
      same: (slug, flow, order) => `'${slug}' ya sigue el flujo ${flow} — orden de fases: ${order}.`,
      approvedStay: (list) => `Las fases ya aprobadas siguen aprobadas: ${list}.`,
      created: (order) => `flujo design-first — orden de fases: ${order} (los requisitos se escriben después de aprobar el diseño).`,
      nextNote: (order) => `(flujo design-first: ${order})`,
      laterPhase: (detail) => `requirements.md es una fase posterior (design-first) — ${detail}`,
    },
    branch: {
      invalid: (name) => `'${name}' no es un nombre de rama que dev-spec pueda pasar a git: solo letras, dígitos, '.', '_', '+', '-' y '/' (sin espacios, comillas ni caracteres de la shell), sin '..' ni '//', ninguna parte que empiece por '.' o termine en '.lock', sin '-' ni '/' al principio, sin '/' ni '.' al final, nunca HEAD — como máximo 200 caracteres.`,
      empty: "branch: indica un nombre, o true para el nombre por defecto (feature/<slug> · fix/<slug> en un bugfix · spike/<slug> en un spike).",
      noGit: (name) => `Aquí no hay un repositorio git — no se registró ninguna rama (${name} habría sido la rama de la función; la función se creó).`,
      exists: (name) => `Ya existe una rama git llamada ${name} — no se registró, y nunca se cambia a ella (puede tener otro trabajo): elige otro nombre (branch: "<nombre>" · --branch <nombre>), o deja la opción fuera.`,
      kept: (name, asked) => `La rama de la función sigue siendo ${name}, registrada cuando empezó (${asked} no se registró).`,
      run: (command) => `La rama propia de la función: ejecuta ${command} para empezar en ella (este servidor nunca ejecuta git).`,
      notOn: (name, current, command) => `La rama de esta función es ${name} y estás en ${current} — primero ${command}.`,
      summary: (name, base, short) => `Rama: \`${name}\`${base ? ` — desde \`${base}\`` : ""}${short ? ` en ${short}` : ""}`,
      finishLine: (name, base) => (base ? `Rama ${name} (desde ${base}): 1. haz merge en ${base} en local — git switch ${base}, luego git merge ${name} · 2. mantén la rama.`
        : `Rama ${name}: 1. haz merge en local en la rama de la que partió · 2. mantén la rama.`),
      statusLine: (name, base, short, current) => `  rama: ${name}${base ? ` (desde ${base}${short ? ` en ${short}` : ""})` : short ? ` (desde ${short})` : ""}${current ? (current === name ? " — estás en ella" : ` — estás en ${current}`) : ""}`,
      logSince: (base, short) => `  leído desde el inicio de la función: ${base ? base + " en " : ""}${short} (git log ${short}..HEAD)`,
      cliCreated: (name, base, short) => `  Rama ${name} creada${base ? ` desde ${base}` : ""}${short ? ` (${short})` : ""} — ya estás en ella.`,
      cliSwitched: (name) => `  Ahora en la rama de la función ${name}.`,
      cliOn: (name) => `  En la rama de la función ${name}.`,
      cliGitMissing: (command) => `  ▲ git no pudo ejecutarse aquí — la rama está registrada pero no se creó: ${command}`,
      cliFailed: (command, why) => `  ▲ ${command} falló${why ? `: ${why}` : ""} — la rama está registrada; ejecuta el comando cuando esté resuelto.`,
      cliTrackWord: (word) => `--branch ${word}: '${word}' es un track — pon los tracks antes de --branch (create "<nombre>" ${word} --branch), o escribe --branch=${word} para una rama con ese nombre.`,
      baseWhy: { partial: "un clon parcial no tiene todos los objetos, y dev-spec nunca hace fetch", git: "git no pudo calcular el merge — un clon superficial (shallow: el recuento puede quedarse corto, y el merge necesita el historial — primero git fetch --unshallow), historiales sin relación o un git anterior a 2.38" },
      baseBehind: (base, n, conflicts, more, why, slug) => `Las verificaciones del proyecto se ejecutaron en una rama a la que le faltan ${n == null ? "commits" : n + " commit(s)"} ${base ? "de " + base : "de la rama en la que va a entrar"}` +
        (conflicts && conflicts.length ? ` — hacer el merge da conflictos en ${conflicts.join(", ")}${more ? ` y ${more} más` : ""}` : why ? ` (conflictos sin comprobar: ${why})` : " (el merge: sin conflictos)") +
        `: lo que ibas a integrar aún no ha pasado por las verificaciones. Haz merge ${base ? `de ${base} en la rama (git merge ${base})` : "de ella en la rama"} y vuelve a ejecutar las verificaciones: ${DEV_SPEC} finish ${slug} --run.`,
      baseMoved: (base, from, to, slug) => `${base || "La rama en la que va a entrar"} se movió desde que se ejecutaron las verificaciones del proyecto (${from} → ${to}; un merge de esta rama en ella también la mueve): sus commits nuevos aún no han pasado por las verificaciones con esta rama. ` +
        `Haz merge ${base ? `de ${base} en la rama otra vez (git merge ${base})` : "de ella en la rama otra vez"} y ejecuta las verificaciones: ${DEV_SPEC} finish ${slug} --run.`,
      baseSummary: (status, base, tip, n, runTip) => `Base: \`${base || "?"}\`${tip ? ` @${tip}` : ""} — ` + (status === "behind" ? `las verificaciones del proyecto se ejecutaron sin ${n == null ? "algunos" : n} de sus commits`
        : status === "moved" ? `se movió desde que se ejecutaron las verificaciones del proyecto (vieron @${runTip})` : status === "same-tree" ? "su punta tiene el árbol del commit en el que se ejecutaron las verificaciones"
          : "las verificaciones del proyecto se ejecutaron en una rama que la contiene"),
      baseUpstream: (up, n, base, slug) => `${up} — el upstream ${base ? "de " + base : "de la rama en la que va a entrar"}, según el último fetch antes de las verificaciones — tiene ${n} commit(s) que no tienen ni ${base || "esa rama"} ni la rama verificada: lo que entra después de un pull aún no ha pasado por las verificaciones. ` +
        `Pon ${base || "esa rama"} al día (git pull en ella), haz merge de ella en la rama y vuelve a ejecutar las verificaciones: ${DEV_SPEC} finish ${slug} --run.`,
      baseSummaryUpstream: (up, n) => `; ${up}, su upstream, tiene ${n} commit(s) más (según el último fetch antes de las verificaciones)`,
    },
    importPlans: {
      plansDir: "El plan mode de Claude Code guarda los planes en plansDirectory (por defecto ~/.claude/plans — fuera del proyecto): copia primero el plan dentro del proyecto, o apunta plansDirectory a una carpeta dentro de él.",
      several: (dir, list) => `'${dir}' contiene varios documentos (${list}) — indica el que quieres importar.`,
      planTitle: "Plan",
      wNoSteps: "no se encontró ninguna checklist, lista de to-dos ni de pasos — se mantuvo el tasks.md del scaffold (divide el trabajo en tareas con /spec <función> tasks)",
      wCancelled: (list) => `to-dos cancelados importados como tareas abiertas (elimina los que ya no apliquen): ${list}`,
      wNoDesignLeft: "no quedó nada para el diseño aparte de los criterios y los pasos — se mantuvo el design.md del scaffold",
      wNotExecPlan: "no se encontraron secciones de ExecPlan (Progress, Decision Log, Concrete Steps, Validation and Acceptance …) — ¿es un ExecPlan? Prueba la herramienta 'plan'.",
      decisionsHeading: "## Decisiones",
      nonFunctional: "## Requisitos No Funcionales",
      wUnknownAc: (story, task, list) => `${story}, '${task}': la(s) referencia(s) de AC ${list} no corresponden a ningún criterio de esa historia — se mantienen como están`,
      wWorkflow: (list) => `registros de workflow de BMAD no importados (se quedan donde están): ${list}`,
    },
    // spec_import {tool: "fluidplan"} (ver el bloque EN).
    importFluidplan: {
      several: (dir, list) => `'${dir}' contiene varios planes de fluidplan (${list}) — indica el que quieres importar (su carpeta, su plan.json o su PLAN.md).`,
      notFluidplan: (file) => `'${file}' no es un PLAN.md ni un DECISIONS.md de fluidplan (sin título '<título> — execution plan' / '<título> — decisions', sin tarea '### [ ] 1.1 <tarea> · D1').`,
      notFluidplanText: "El texto no es un PLAN.md ni un DECISIONS.md de fluidplan (sin título '<título> — execution plan' / '<título> — decisions', sin tarea '### [ ] 1.1 <tarea> · D1').",
      decisionsIntro: "El contexto, la elección y las consecuencias de cada decisión están en decisions.md.",
      rejectedMark: "rechazada",
      openMark: (state) => `aún abierta en fluidplan (${state})`,
      chosen: "elegida",
      tradeoffsHead: ["Decisión", "Opción", "Pros", "Contras", "Esfuerzo"],
      context: "## Contexto",
      sourceDoc: (p) => `Documento de origen: \`${p}\``,
      glossary: "## Glosario",
      finalCheck: "## Verificación final",
      visuals: "## Visuales",
      outOfScope: "## Fuera de Alcance",
      openDecisions: "## Decisiones abiertas",
      openLine: (id, title, state, acs, note) => `- [NEEDS CLARIFICATION] **${id} · ${title}** — ${state}${note ? `: ${note}` : ""}${acs ? ` (los criterios que determina: ${acs})` : ""}: decídela en fluidplan, o aquí, antes de aprobar los requisitos`,
      constraints: "## Restricciones Globales",
      themes: "## Temas",
      revisionNote: (round, note) => `Revisión (ronda ${round}): ${note}`,
      label: {
        decision: "Decisión", deletes: "A eliminar", untraced: "Otros ficheros indicados (sin rastreo)", verify: "Verificar (sin marcador)", do: "Hacer", remark: "Observación", remarks: "Observaciones",
        itemsKept: "Elementos conservados", items: "Elementos", importance: "Importancia", phase: "Fase", page: "Tema", proposal: "Propuesta", rewritten: "reescrita por quien revisó",
        pros: "pros", cons: "contras", effort: "esfuerzo", cost: "coste", others: "Otras opciones", dependsOn: "Depende de", fluidplan: "decisión de fluidplan",
        question: "Pregunta abierta en el origen", sourceRef: "En el origen", learnMore: "Más", subtitle: "Subtítulo",
      },
      importance: { critical: "crítica", important: "importante", minor: "menor" },
      verdict: { pending: "sin respuesta", modify: "a cambiar", explain: "con una pregunta", ko: "rechazada", mixed: "parcialmente decidida" },
      otherOption: "otra opción (descrita en la observación)",
      rejected: (reason) => `Rechazada — fuera de esta función${reason ? `: ${reason}` : "."}`,
      wDraft: (pending, revise) => `el plan de fluidplan no está cerrado (DRAFT: ${pending} decisión(es) sin respuesta, ${revise} a revisar) — hay que cerrarlo en fluidplan y finalizarlo, o aclarar aquí las decisiones abiertas`,
      wOpen: (list) => `decisiones aún abiertas en fluidplan — sin entrada en decisions.md, listadas en Decisiones abiertas con [NEEDS CLARIFICATION]: ${list}`,
      wRejected: (list) => `decisiones rechazadas en fluidplan (Not OK) — registradas en decisions.md como rechazadas y listadas en Fuera de Alcance (fluidplan no conserva ninguna de sus tareas): ${list}`,
      wAfter: (task, ref) => `tarea ${task}: after '${ref}' no corresponde a ninguna tarea que el plan conserva — sin _Depends:_ para ella`,
      wPath: (task, p) => `tarea ${task}: '${p}' no es una ruta relativa al proyecto (absoluta, en la carpeta personal, URL, '..' o un glob) — citada en el texto de la tarea, no en _Implements:_`,
      wVerify: (task, cmd) => `tarea ${task}: el comando de verificación '${cmd}' no se puede escribir como marcador _Verify:_ — se mantiene en el texto de la tarea`,
      wRounds: "el historial de rondas de fluidplan (rounds/, los veredictos de las rondas anteriores) no se importa — las decisiones cerradas sí, con su última nota de revisión",
      wCycle: (tasks, dropped) => `tareas ${tasks}: sus 'after' forman un ciclo — ninguna podía empezar. Quitado: ${dropped} (tarea → la tarea posterior de la que dependía, contra el orden del plan); corrige el orden en fluidplan`,
      wNoExport: "state.json dice que el plan se exportó, pero no se encontró su PLAN.md (la carpeta del plan, el output de plan.json, el outputDir de fluidplan.config.json) — las tareas vienen de plan.json, sin sus marcas de hechas",
      wNoDecisions: "no hay DECISIONS.md ni plan.json junto al PLAN.md — decisions.md solo tiene lo que PLAN.md dice de cada decisión (la elección y la importancia: sin porqué, sin alternativas)",
      wBadJson: (file, err) => `${file} no es un objeto JSON válido (${err}) — no se leyó`,
      wVisuals: (list) => `los visuales de fluidplan los dibuja su página — citados en design.md (Visuales), no dibujados: ${list}`,
      wNoTasks: "el plan no conserva ninguna tarea — se mantuvo el tasks.md del scaffold",
    },
  };

// spec quality: steering amendments, cross-feature acceptance criteria, the glossary. One group per
// language, merged into MSG (pt-BR derives from pt's). Check ids, reason codes and file names stay English.
const quality = {
    steeringChange: { modified: "modificado", removed: "eliminado" },
    steeringItem: (phase, day, files) => `${phase} (aprobado el ${day}): ${files}`,
    steeringDoctor: (items, slug) => `steering modificado después de la aprobación — ${items}: revisa según el steering modificado y vuelve a aprobar (${DEV_SPEC} impact ${slug} --phase steering; sin función lista todas las afectadas).`,
    naSteering: (phases, files, slug) => `Nota: el steering cambió después de la aprobación de ${phases} (${files}) — revisa según él y vuelve a aprobar si sigue siendo válido (${DEV_SPEC} impact ${slug} --phase steering).`,
    impactNeedsName: (phases) => `falta el nombre — solo la fase 'steering' funciona para todo el proyecto (sin función). Fases: ${phases}.`,
    impactNoReopen: "reopen no se aplica a la fase 'steering' — no se desmarca nada: revisa las funciones listadas y vuelve a aprobar sus requisitos / su diseño.",
    impactHead: (n, feature) => (feature
      ? (n ? `Steering — ${feature}: aprobada con una versión anterior de steering que cambió desde entonces` : `Steering — ${feature}: ninguna aprobación se hizo con steering que cambió desde entonces`)
      : (n ? `Steering — ${n} función(es) activa(s) aprobada(s) con una versión anterior de steering que cambió desde entonces` : "Steering — ninguna aprobación de requisitos / diseño se hizo con steering que cambió desde entonces")),
    impactUntracked: (list) => `aprobadas antes de la 1.16 (sin fingerprints del steering — nunca señaladas): ${list}`,
    impactUnreadable: (list) => `omitidas — .state.json ilegible: ${list}`,
    impactReReview: (slug, phase) => `Revisa cada una según el steering modificado y vuelve a aprobar (/approve ${slug} ${phase}) — la aprobación registra el steering actual.`,
    xacKind: { duplicate: "casi duplicado", conflict: "posible conflicto" },
    xacWhy: (reason, pct, nums) => (reason === "opposite-modal" ? `DEBE vs NO DEBE, ${pct}% parecidos` : reason === "different-numbers" ? `números distintos ${nums}, ${pct}% parecidos` : `${pct}% parecidos`),
    xacItem: (mine, other, kind, why) => `${mine} ↔ ${other} (${kind}: ${why})`,
    xacDoctor: (n, list) => `${n} par(es) de criterios se parecen a los de otra función activa o pueden contradecirlos — ${list}. Únelos o reescríbelos, o declara _Supersedes: <feature>/US-n.AC-m_ en el más reciente.`,
    xacMore: (n) => `… +${n}`,
    xacHeading: "Posibles duplicados / conflictos",
    xacIntro: "Criterios de aceptación de funciones activas distintas que se parecen (casi duplicados) o pueden contradecirse (el mismo disparador con DEBE vs NO DEBE, o números distintos) — una heurística: únelos o reescríbelos, o declara _Supersedes:_ en el más reciente.",
    xacTruncated: "(limitado — no se compararon todos los criterios)",
    glossaryQuestion: (locs, word, term, def) => `${locs}: '${word}' — el glosario dice ${term}${def ? ` (${def})` : ""}. Usa "${term}", o corrige .specs/steering/glossary.md si '${word}' significa otra cosa aquí.`,
    glossaryMore: (n) => `… y ${n} palabra(s) más que el glosario manda evitar — ver spec_doctor (glossary).`,
    glossaryItem: (word, term, locs) => `'${word}' → ${term} (${locs})`,
    glossaryDoctor: (n, list) => `${n} uso(s) de palabras que el glosario manda evitar — ${list} (spec_clarify pregunta por cada una)`,
    glossaryOk: (n) => `ninguna palabra que el glosario manda evitar en requirements.md / design.md (${n} término(s))`,
    glossaryTruncated: (read, total) => `glossary.md tiene ${total} entradas — solo se leen las primeras ${read} (divídelo o recórtalo)`,
    briefGlossaryHeading: "## Glosario (términos que usa esta tarea)",
    briefGlossaryIntro: "Usa estas palabras tal como están definidas (.specs/steering/glossary.md) — nunca las que hay que evitar; en los comentarios y los nombres nuevos, cada una va en el idioma del código (el `_Code language:_` de tech.md; si no, lo que usa el código o una regla escrita; si no, inglés); en el texto que ve el usuario, en el idioma del producto:",
    briefGlossaryAvoid: (list) => `evitar: ${list}`,
    briefGlossaryOmitted: (list) => `Se aplican más entradas (tamaño) — léelas en .specs/steering/glossary.md: ${list}`,
    // 1.35 el registro del design system (.specs/steering/design-system.md): la comprobación ui-design-system de spec_doctor (por estado),
    // la nota de la fila que spec_finish añade por cada componente Nuevo y la tabla que agrega cuando el fichero no termina en una.
    dsLegacy: (d, v) => `diseño aprobado antes de la ${v} — solo se exige a partir de su próxima aprobación (${d})`,
    dsNoSection: "el diseño no tiene sección Uso del Design System — nada que comprobar contra el registro",
    // 1.37 la comprobación ui-deprecated de spec_doctor: una fila Reutilizar / Extender que nombra un componente que el registro
    // marca con `_Deprecated: use X_` (un aviso)
    dsDeprecatedNone: "la sección Uso del Design System no reutiliza ningún componente que el registro marque como obsoleto",
    dsDeprecated: (n, list) => `la sección Uso del Design System reutiliza o extiende ${n} ${n === 1 ? "componente que el registro (.specs/steering/design-system.md) marca como obsoleto" : "componentes que el registro (.specs/steering/design-system.md) marca como obsoletos"} — ${list}: pasar a lo que indica su marcador, o nombrar ese componente en las notas de la fila para decir por qué este se queda`,
    dsDeprecatedItem: (name, use) => (use ? `'${name}' (usar ${use})` : `'${name}'`),
    // 1.39: la nota de deprecatedUses en el informe del proyecto — lo que la búsqueda no ve
    dsDepUsesNote: "Leído: los ficheros .tsx / .jsx / .js y .mdx / .vue / .svelte / .astro del proyecto, salvo tests y stories. No visto: un fichero .ts (un registro, una tabla de rutas, las importaciones de un componente Angular), un import() dinámico, un módulo que solo nombra un alias del bundler o un módulo virtual, una reexportación con otro nombre fuera del index de una carpeta de componentes, una etiqueta que una importación automática nombra por su carpeta (el <BaseCard> de Nuxt para components/base/Card.vue), una exportación que no es un componente o un tipo a través de un barrel. Ninguna importación encontrada no quiere decir que no se use: comprueba lo que no se lee antes de eliminar un fichero.",
    // 1.38 la matriz de estados de +ui: la etiqueta de cada estado por su id (estable, en inglés) y las celdas de la cabecera
    // (UI_STATES — la tabla de la plantilla se construye con los mismos valores)
    uiStateLabels: UI_STATES.labels, uiStateHead: UI_STATES.head, uiStateView: UI_STATES.view, uiStateA11y: UI_STATES.a11y,
    // …y la comprobación ui-states de spec_doctor sobre ella (un aviso en el tamaño m / l y sin tamaño, una nota en el s — nunca un fallo)
    usUnfilled: "la sección [UI] Estados de la Interfaz aún no está escrita — su matriz de estados se comprueba cuando lo esté",
    usNa: "la sección [UI] Estados de la Interfaz dice n/a — ninguna vista que comprobar",
    usNone: "ninguna matriz de estados en [UI] Estados de la Interfaz (la tabla de la plantilla: Estado, una columna por vista y después Anunciado · foco) — una matriz en prosa no se comprueba",
    usOk: (views, n) => `la matriz de [UI] Estados de la Interfaz responde a los ${n} estados ${views === 1 ? "en su vista" : `en sus ${views} vistas`}`,
    usOpen: (n, list) => `la matriz de [UI] Estados de la Interfaz deja ${n} ${n === 1 ? "hueco" : "huecos"}, un estado de la lista ni descrito ni n/a — ${list}. Una fila por estado; en cada vista, qué ve y qué puede hacer el usuario, o n/a — por qué (4+ palabras); una celda n/a responde a toda la fila (references/ui-design-patterns.md → The states every view needs)`,
    usNoRow: (labels) => `sin fila: ${labels}`,
    usView: (view, labels) => `${view}: ${labels}`,
    usTable: (n, item) => `tabla ${n} › ${item}`,
    usSmall: (d) => `en el tamaño s, la matriz queda a criterio del autor — ${d}`,
    usTruncated: (t, r, v, h) => `solo se leyeron las primeras ${t} tablas, ${r} filas de cada una, ${v} columnas de vista y las primeras ${h} celdas de una cabecera`,
    dsUnfilled: "la sección Uso del Design System aún no está escrita — se comprueba contra el registro cuando lo esté",
    dsNoRegistry: `todavía no hay registro del design system (.specs/steering/design-system.md) — el inventario único de componentes y tokens a partir del cual construyen todas las funcionalidades +ui. Para crearlo a partir del código: steering_scaffold {file: "design-system.md"} · ${DEV_SPEC} steering design-system.md`,
    dsEmptyRegistry: `el registro del design system (.specs/steering/design-system.md) todavía no enumera ningún componente — falta añadir los que ya existen (spec_scan {designSystem: true} · ${DEV_SPEC} design-system muestra lo que tiene el código)`,
    dsEmptyRegistryLibraries: (libs) => `el registro del design system (.specs/steering/design-system.md) todavía no enumera ningún componente, y ninguna biblioteca que declara (${libs}) es un paquete del que depende el proyecto — falta añadir los componentes que ya existen (spec_scan {designSystem: true} · ${DEV_SPEC} design-system muestra lo que tiene el código), o indicar la biblioteca por el nombre de su paquete en _Libraries:_ (@scope/nombre, o una dependencia de package.json)`,
    dsNa: "la sección Uso del Design System dice n/a — esta funcionalidad no usa ningún componente",
    dsNoRows: "la sección Uso del Design System no tiene ninguna fila de componente — cada uno en una fila `| Tipo | Componente | Por qué / notas |` (Tipo: Reutilizar · Extender · Nuevo), para poder comprobarlo contra el registro; o una sola línea: n/a — por qué esta funcionalidad no usa ningún componente",
    dsMismatch: (n, list) => `la sección Uso del Design System y el registro (.specs/steering/design-system.md) no coinciden en ${n} ${n === 1 ? "fila" : "filas"} — ${list}`,
    dsProblem: {
      unknown: (name, near) => `'${name}' no está en el registro${near ? ` (¿será ${near}?)` : ""}: reutilizar un componente enumerado, añadir su fila cuando el código ya lo tiene, indicar una biblioteca que el registro declara en _Libraries:_ (Componente (@biblioteca)), o usar una fila Nuevo`,
      listed: (name, near) => `'${name}' está marcado como Nuevo, pero el registro ya enumera ${near}: pasa a ser una fila Reutilizar o Extender — o, si lo construyó esta funcionalidad, la fila del registro lleva _From: <su slug>_`,
      near: (name, near) => `el Nuevo '${name}' se parece a ${near}, que el registro enumera: reutilizar o extender ${near}, o decir en las notas de la fila por qué ${near} no sirve`,
      "no-why": (name) => `el Nuevo '${name}' no dice por qué no sirve ningún componente enumerado`,
    },
    dsGate: (d, size) => `${d} — un diseño de tamaño ${size} lo necesita antes de su aprobación`,
    dsOk: (reuse, extend, news) => `la sección Uso del Design System coincide con el registro (Reutilizar: ${reuse} · Extender: ${extend} · Nuevo: ${news})`,
    dsTruncated: (read, total) => `el registro tiene ${total} componentes — solo los primeros ${read} se leen con sus detalles (recórtalo: solo se lee este fichero)`,
    dsTable: { components: "| Componente | Ruta | Variantes | Notas |" },
    dsRegistered: (list) => `añadido al registro del design system (.specs/steering/design-system.md): ${list}`,
    // 1.41 el reference-examples del doctor (la tabla ## Ejemplos de Referencia de structure.md)
    refExamplesGone: (list, more, file) => `${file} → Ejemplos de Referencia nombra ficheros que ya no existen: ${list}${more ? ` (+${more})` : ""} — apunta la fila al fichero que hay que copiar ahora, o elimínala (un brief la nombra, nunca la cita)`,
    refExamplesTruncated: (n, max, file) => `${file} → Ejemplos de Referencia: ${n} fila(s) más allá de las primeras ${max} sin leer — limita la tabla a los patrones que importan`,
    refExamplesUnread: (file) => `${file} → Ejemplos de Referencia no tiene tabla — no se lee (un brief cita las filas de una tabla: Patrón | Copiar | Se aplica a)`,
    refExamplesOk: (n, file) => `${file} → Ejemplos de Referencia: ${n} fila(s), todos los ficheros existen`,
  };

// every design weighs its choices: doctor's design-tradeoffs / design-risks details (keyed by check id, then by the
// section state: missing · template · empty · few · filled) and spec_clarify's consistency nudge. pt-BR derives from pt.
const designWeigh = {
    "design-tradeoffs": {
      filled: (n) => (n ? `${n} opción(es) sopesada(s)` : "escrita en prosa (sin lista de opciones — las opciones sopesadas en un párrafo, o por qué este diseño no tiene ninguna decisión clave)"),
      missing: () => "sin sección Alternativas y Compensaciones — enumera las opciones sopesadas para cada decisión clave (pros, contras, coste de equivocarse, la elegida y por qué)",
      template: () => "Alternativas y Compensaciones sigue siendo la plantilla — sustituye sus placeholders por las opciones realmente sopesadas",
      empty: () => "Alternativas y Compensaciones está vacía — enumera las opciones sopesadas para cada decisión clave",
      few: (n, min) => `Alternativas y Compensaciones enumera ${n} opción(es) — sopesa al menos ${min} por decisión clave (una fila de la tabla o un punto cada una: una opción sola nunca se sopesó), o explica en una frase por qué no hay ninguna decisión clave`,
    },
    "design-risks": {
      filled: (n) => (n ? `${n} riesgo(s) enumerado(s)` : "escrita (sin fila ni punto — un honesto 'ningún riesgo relevante' cuenta)"),
      missing: () => "sin sección Riesgos — enumera lo que podría hacer erróneo el diseño o retrasar la entrega (probabilidad, impacto, mitigación, responsable)",
      template: () => "Riesgos sigue siendo la plantilla — sustituye sus placeholders por los riesgos reales (o explica por qué no hay ninguno)",
      empty: () => "Riesgos está vacía — un honesto 'ningún riesgo relevante, porque X' sirve; en blanco no",
      few: () => "Riesgos no enumera ningún riesgo",
    },
    // la sección Reutilización e Integración (los estados de arriba, más `integration`: el integration-plan.md de una
    // función brownfield → Puntos de Integración la sustituye).
    "design-reuse": {
      filled: (n) => (n ? `${n} elemento(s) indicado(s) (reutilizado / extendido / nuevo)` : "escrita (sin fila ni punto — 'proyecto nuevo: aún nada que reutilizar' cuenta)"),
      missing: () => "sin sección Reutilización e Integración — indica los módulos, componentes, helpers o servicios existentes que esta función reutiliza o extiende (con sus rutas), qué es nuevo y por qué nada de lo existente sirve, y dónde vive el código nuevo",
      template: () => "Reutilización e Integración sigue siendo la plantilla — sustituye sus placeholders por lo que esta función realmente reutiliza, extiende y añade (o indica que es un proyecto nuevo)",
      empty: () => "Reutilización e Integración está vacía — indica qué se reutiliza o extiende, o explica en una línea por qué nada (proyecto nuevo); en blanco no",
      few: () => "Reutilización e Integración no indica nada",
      integration: (n) => `cubierta por integration-plan.md → Puntos de Integración${n ? ` (${n} elemento(s))` : ""}`,
    },
    "design-silent-regressions": {
      filled: (n) => (n ? `${n} número(s) indicado(s) que pueden empeorar con las pruebas en verde` : "escrita (sin fila — 'Ninguna — por qué' cuenta)"),
      missing: () => "sin sección Regresiones Silenciosas — indica qué número puede empeorar con todas las pruebas en verde (el tamaño de un bundle, un p95, las consultas por solicitud, los tokens por llamada), una fila por cada línea METRIC que imprime un check del proyecto, o escribe 'Ninguna — por qué' (la sección de presupuesto de un track fija los objetivos; esta nombra el check que imprime el número — references/verification.md → Metrics that regress silently)",
      template: () => "Regresiones Silenciosas sigue siendo la plantilla — indica los números que un check del proyecto imprime como líneas METRIC, o escribe 'Ninguna — por qué'",
      empty: () => "Regresiones Silenciosas está vacía — una fila por número que un check del proyecto imprime como línea METRIC, o 'Ninguna — por qué'; en blanco no es una respuesta",
      few: () => "Regresiones Silenciosas no indica nada",
    },
    legacyApproval: (d, v = "1.17") => `diseño aprobado antes de la ${v} — solo se exige a partir de su próxima aprobación (${d})`,
    // 1.28: la Reutilización e Integración de un diseño de tamaño m / l es una comprobación de la aprobación
    reuseGate: (d, size) => `${d} — un diseño de tamaño ${size} la necesita antes de su aprobación`,
    reuseGateLegacy: (d, size) => `${d} — aprobado antes de la 1.28: un diseño de tamaño ${size} la necesita en su próxima aprobación`,
    clarifyConsistency: (words) => `La spec menciona ${words}, pero ni los requisitos ni el diseño dicen nada de consistencia ni de idempotencia (la respuesta va en Alternativas y Compensaciones / Riesgos del diseño, o en un requisito): ¿qué debe tener éxito o fallar a la vez (atomicidad, nivel de aislamiento), quién más escribe los mismos datos a la vez, consistencia fuerte o eventual (qué desfase es aceptable), y cuál es la garantía de entrega y la idempotencia de todo lo asíncrono?`,
    // 1.33: un flujo crítico — un recurso limitado o un flujo de dinero (inventario, un cupón, un saldo, una reserva, una invitación,
    // una cuota, un pago)
    clarifyCriticalFlow: (words) => `La spec menciona ${words} — un flujo crítico: dos peticiones idénticas en el mismo milisegundo (un doble clic, un webhook reenviado) leen ambas antes de que ninguna escriba. ¿Qué impide el efecto doble, en la base de datos: una restricción de unicidad, UNA actualización condicional que compruebe las filas afectadas (UPDATE … WHERE qty > 0), un bloqueo de fila (SELECT … FOR UPDATE) para una regla compleja; en los pagos, una clave de idempotencia en cada llamada a la pasarela y una tabla de eventos procesados para los webhooks? ¿Y el servidor recalcula el precio, el descuento y los permisos en lugar de fiarse de los del cliente? (La respuesta va en el diseño — references/critical-flows.md.)`,
    // los detalles de spec_doctor: critical-flows (el diseño) y critical-flow-tests (el plan de pruebas)
    criticalFlows: {
      open: (words) => `la spec nombra un flujo crítico (${words}) pero ni los requisitos ni el diseño dicen qué hacen dos peticiones idénticas a la vez — resuélvelo en la base de datos (una restricción de unicidad, una actualización condicional que compruebe las filas afectadas, un bloqueo de fila con SELECT … FOR UPDATE; en los pagos y webhooks una clave de idempotencia y una tabla de eventos procesados), o explica en una sección Flujos críticos por qué no hace falta ninguno — un flujo que solo lee (un saldo en un panel) se responde con una línea en ## Flujos críticos: "Ninguno: esta función solo lee el saldo" (references/critical-flows.md)`,
      answer: (words) => `flujo crítico (${words}) — la spec dice qué hacen dos peticiones idénticas a la vez`,
      section: (words) => `flujo crítico (${words}) — respondido en la sección Flujos críticos del diseño`,
      rowsOk: (words) => `flujo crítico (${words}) — el plan de pruebas repite la petición (dos veces, y dos a la vez) y cubre el acceso de otro usuario donde la spec lo exige`,
      rowsMissing: (words, gaps) => `flujo crítico (${words}) — al plan de pruebas le falta ${gaps}: pruebas de integración en la ruta real, contra una base de datos de pruebas separada, nunca la de producción (references/critical-flows.md)`,
      gap: {
        repetition: "una fila de repetición (la misma petición dos veces, y dos a la vez: un solo efecto)",
        "other-user": "una fila para los datos de otro usuario (rechazado, nada cambia)",
      },
      legacyPlan: (d, v = "1.33") => `plan de pruebas aprobado antes de la ${v} — solo se exige a partir de su próxima aprobación (${d})`,
    },
    // 1.62: la superficie expuesta — lo que la función abre a quien llegue al servidor, y la pregunta que una herramienta de ataque hace primero
    exposed: {
      name: { login: "un inicio de sesión", record: "un registro leído por su id", admin: "un área de administración", upload: "una subida de ficheros", url: "una dirección que alguien escribe", link: "un enlace compartido" },
      ask: {
        login: "¿cuántos intentos fallidos hasta tener que esperar, y un nombre incorrecto responde lo mismo que una contraseña incorrecta?",
        record: "¿qué recibe otro usuario con sesión iniciada cuando pide un id que no es suyo (404, nada leído, nada cambiado)? ¿Qué campos no puede fijar nunca el cliente (el dueño, el rol, el precio)?",
        admin: "¿qué recibe un usuario con sesión iniciada que no es administrador en cada una de sus rutas, y no solo en el menú?",
        upload: "¿qué tipos y qué tamaño, con un nombre creado por el servidor, servidos desde dónde?",
        url: "¿a qué hosts puede conectarse el servidor — y se rechaza una dirección interna (localhost, 169.254.169.254, una redirección a una de ellas)?",
        link: "¿el token es largo y aleatorio, cuándo caduca, quién puede revocarlo?",
      },
      clarify: (list) => `La spec abre algo a quien llegue al servidor, y las herramientas de ataque lo prueban antes que cualquier truco — ${list} Escribe cada respuesta como un criterio (SI … ENTONCES EL SISTEMA DEBE …), para que tenga su propia prueba. (references/exposed-surface.md)`,
      open: (list) => `la spec abre algo a quien llegue al servidor y no dice qué recibe quien no debería usarlo — ${list} Un criterio para cada uno (SI … ENTONCES …) da a cada uno su prueba; o explica en el diseño, en ## Superficie expuesta, por qué no aplica (references/exposed-surface.md)`,
      answered: (names) => `superficie expuesta (${names}) — la spec dice qué recibe quien no debería usarlo`,
      section: "superficie expuesta — respondida en su propia sección del diseño",
    },
  };

// ===========================================================================
// Task brief (spec_task_brief) — the self-contained brief a fresh implementer reads first.
// Labels and loop rules per language; renderBrief() owns the layout. IDs, `_Label:_` markers and
// **Checkpoint:** stay English-stable inside the rendered brief.
// ===========================================================================
const brief = {
    title: (feature, n) => `# Brief de la tarea — ${feature} · tarea ${n}`,
    intro: "Lee esto primero — son tus requisitos. Los valores de abajo son vinculantes; no construyas nada más allá de esta tarea.",
    story: "Historia", phase: "Fase", parallel: "Paralela", tracks: "Tracks", loop: "Ciclo",
    yes: "sí [P]", no: "no",
    inlineOnly: "⚠ **Solo inline** — tarea de prompt/evals: el controlador la ejecuta en la sesión principal (las evals cuestan dinero; aceptar/revertir es una decisión). No la delegues.",
    task: "## Tarea",
    context: "## Dónde encaja (historia de usuario)",
    bug: "## El bug (bug.md)", bugRepro: "Reproducción", bugRootCause: "Causa raíz",
    bugUnfilled: "_Aún sin escribir — ninguna corrección antes de que la causa raíz esté escrita en bug.md._",
    acs: "## Criterios de aceptación (vinculantes)",
    acsNone: "_Ningún criterio de aceptación referenciado — responde NEEDS_CONTEXT en vez de inventar alcance._",
    tests: "## Pruebas a poner en verde",
    testsRed: "## Pruebas que escribe esta tarea — deben FALLAR primero (rojo)",
    evals: "## Evals afectadas",
    metrics: "## Métricas a emitir",
    files: "## Ficheros (_Implements:_)",
    // buscar antes de escribir: las entradas de Reutilización e Integración del diseño para esta tarea, y los ficheros junto a los suyos
    reuse: "## Reutilización — buscar antes de escribir",
    reuseRule: "Antes de escribir cualquier helper, componente, cliente, validador o formateador, busca en el código por concepto y por sinónimos (references/code-reuse-and-quality.md): primero reutilizar, luego extender, y solo entonces crear. Una unidad que extender fuera de los ficheros de esta tarea (_Implements:_) nunca se edita en silencio — detente y pregunta (NEEDS_CONTEXT), o créala localmente y nómbrala en el informe. El bloque **Reuse** de tu informe dice qué se reutilizó, extendió o creó, y por qué.",
    reuseEntries: "Las entradas de Reutilización e Integración del diseño para esta tarea — reutilízalas o extiéndelas antes de escribir nada nuevo:",
    reuseOmitted: (n) => `${n} elemento(s) más coinciden — léelos en design.md (Reutilización e Integración).`,
    reuseNoMatch: (n) => `La sección Reutilización e Integración del diseño enumera ${n} elemento(s), ninguno con los ficheros ni los criterios de esta tarea — léela antes de crear nada nuevo.`,
    reuseFiles: "Ficheros de código existentes junto a los de esta tarea — mira aquí primero:",
    // 1.41: las filas de Ejemplos de Referencia de structure.md para los ficheros de esta tarea (acotadas por el motor; un fichero que ya no existe se nombra, nunca se cita)
    examples: "## Ejemplos de referencia",
    examplesRule: (file) => `Copia la forma de estos ficheros para el mismo patrón (\`${file}\` → Ejemplos de Referencia):`,
    examplesGone: (list) => `Ya no existen — nunca los copies, y di en tu informe que su fila está desactualizada: ${list}`,
    examplesOmitted: (n, file) => `${n} fila(s) más que coinciden — léelas en \`${file}\`.`,
    examplesNoMatch: (n, file) => `\`${file}\` → Ejemplos de Referencia lista ${n} fila(s); ninguna es para los ficheros de esta tarea.`,
    reuseFilesMore: (n, atLeast) => (!atLeast ? `…y ${n} más en la(s) misma(s) carpeta(s).`
      : n ? `…y al menos ${n} más en la(s) misma(s) carpeta(s) — una carpeta grande: solo se leyeron sus primeras entradas.`
        : "…y posiblemente más en la(s) misma(s) carpeta(s) — una carpeta grande: solo se leyeron sus primeras entradas."),
    // 1.35: las entradas del registro del design system para los componentes que nombra el diseño de esta funcionalidad (una tarea que construye una vista)
    designSystem: "## Design system — construir a partir de esto",
    designSystemRule: (file) => `Cada vista se construye con los componentes y los tokens del design system (\`${file}\`). Usa el componente enumerado antes que cualquier marcado propio; una variante nueva entra EN el componente (una prop documentada), nunca como una copia al lado; donde existe un token, nunca un color, un espaciado, un radio ni un tamaño de letra fijos — el token. El bloque **Reuse** de tu informe nombra cada componente que usaste.`,
    designSystemKinds: { reuse: "reutilizar", extend: "extender — una variante nueva", new: "NUEVO — constrúyelo a través del sistema: solo tokens, todos los estados, soporte de teclado y de lector de pantalla" },
    designSystemVariants: (v) => `variantes: ${v}`,
    designSystemOmitted: (n) => `${n} componente(s) más — léelos en design.md ([UI] Uso del Design System).`,
    designSystemUnknown: (list) => `Fuera del registro — pregunta antes de construirlos (NEEDS_CONTEXT): ${list}`,
    designSystemNoRows: (file) => `El diseño no tiene ninguna fila de componente — lee \`${file}\` y reutiliza lo que enumera antes de crear nada.`,
    designSystemTokens: (n, sources) => `Tokens: ${n} en el registro${sources ? ` — definidos en ${sources}` : ""}.`,
    designSystemUnits: (list, more) => "Unidades — la tabla del registro, la convención del equipo: " + (list
      ? list + "." + (more ? ` (${more} ${more === 1 ? "fila" : "filas"} más en el registro)` : "")
      : `la primera fila es demasiado larga para citarla aquí — ${more} ${more === 1 ? "fila" : "filas"} en el registro: ${more === 1 ? "léela" : "léelas"} allí.`),
    designSystemLibraries: (list) => `Bibliotecas de componentes sobre las que se apoya el proyecto: ${list}.`,
    design: "## Contexto de diseño",
    designToc: (p) => `Diseño completo: \`${p}\` — secciones:`,
    designOmitted: "Relevantes pero no incluidas (tamaño) — léelas en design.md:",
    steering: "## Restricciones globales",
    constraintsIntro: "Vinculantes para toda tarea (tasks.md → Restricciones Globales):",
    verification: "## Verificación (_Verify:_)",
    verifyRule: "Ejecuta cada comando _Verify:_ de arriba sobre el código final y pon en el informe el comando exacto, su exit code y las últimas líneas de la salida — el controlador los registra con spec_complete_task como evidencia de la tarea.",
    steeringRead: "Lee antes de programar:",
    codeLanguage: (value, line) => `**Code language:** ${value} (\`.specs/steering/tech.md\` L${line}) — los comentarios y los nombres nuevos siguen ese idioma, sea cual sea el idioma de este brief; el texto que ve el usuario sigue el idioma del producto; un nombre existente se queda como está.`,
    unresolved: "## ⚠ Referencias sin resolver",
    unresolvedNote: "La tarea cita estos IDs pero la spec no los define. Responde NEEDS_CONTEXT en vez de adivinar.",
    dod: "## Definición de hecho",
    loopRules: {
      core: [
        "Implementa exactamente lo que exigen la tarea y sus criterios de aceptación — nada más (YAGNI).",
        "Ejecuta la suite de pruebas existente: todo lo que estaba en verde sigue en verde.",
        "Haz commit con un mensaje convencional que cite la tarea (p. ej. `feat(ámbito): … — tarea #N`).",
        "Nunca modifiques una prueba existente para que pase. Si una prueba parece incorrecta, para y responde BLOCKED.",
      ],
      tdd: [
        "Primero ROJO: ejecuta las pruebas objetivo y confirma que fallan por la razón correcta (aserción / no implementado — no una errata ni un import que falta). Pon el comando y la salida en el informe.",
        "Escribe el código mínimo que pone las pruebas objetivo en verde.",
        "Ejecuta la suite COMPLETA: objetivos en verde, las que estaban en verde siguen en verde, las de tareas futuras siguen en rojo.",
        "Refactoriza solo en verde. Nunca cambies la expectativa de una prueba planificada — si parece incorrecta, para y responde BLOCKED.",
        "Haz commit citando la tarea y las pruebas que pone en verde (`Makes T-01, T-02 green`).",
      ],
      "ai-prompt": [
        "Registra la baseline de las evals antes de cambiar nada.",
        "Edita el prompt en un fichero versionado NUEVO (`prompts/vN.md`), nunca en el mismo.",
        "Ejecuta el harness de evals completo tantas veces como dice eval-plan.md y decide por las medianas: acepta solo si la mediana de golden subió al menos el delta de decisión y más allá de la dispersión de la baseline, o se mantuvo (dentro de la dispersión, o una ganancia menor), y adversarial se mantuvo — una bajada más allá de la dispersión: revierte.",
        "Haz commit con el delta de evals, medianas y dispersiones (`Eval delta: golden 84% (83–85) → 88% (87–89)`).",
      ],
    },
    metricsRule: "Cada métrica listada arriba se emite de verdad — muestra la evidencia en el informe.",
    portRules: {
      port: () => "Tarea del port: conserva el comportamiento exactamente — las mismas salidas, errores y efectos secundarios que el código antiguo. Una limpieza o un cambio que detectes va a design.md → [PORT] Mejoras Aplazadas, nunca a esta tarea.",
      after: (d) => `Después del port: la verificación diferencial (tarea ${d}) sigue en verde salvo las diferencias que piden los criterios de esta tarea — cada una listada en design.md → [PORT] Verificación Diferencial con el ID del criterio. Ejecuta de nuevo el _Verify:_ de la tarea ${d} cuando termines esta tarea.`,
    },
    redRules: [
      "Esta es una tarea ROJA: escribe (o conserva) las pruebas planificadas exactamente como las describe el plan de pruebas — nada de código de producción ni de arreglo en esta tarea.",
      "Ejecútalas: deben FALLAR por la razón correcta — una aserción o \"no implementado\". Un fichero de prueba, módulo o script que falta, una errata o un comando que no se ejecuta no es una prueba en rojo (se rechaza como tal).",
      "Las pruebas que pasaban antes siguen en verde: solo pueden fallar las pruebas nuevas de esta tarea. Nunca modifiques una prueba existente.",
      "Haz commit de la prueba que falla citando la tarea y sus T-IDs (`test(ámbito): T-01 red — tarea #N`).",
    ],
    evalsRule: "Este cambio toca una ruta de IA: ejecuta el harness de evals al final, tantas veces como dice eval-plan.md — la mediana de golden se mantiene dentro de la dispersión de la baseline o sube más allá de ella, adversarial se mantiene — y pon las medianas y las dispersiones en el informe.",
    checkpoint: "Cuando la última tarea de esta historia esté hecha, el controlador se detiene para revisión humana en el checkpoint:",
    report: "## Informe",
    reportTo: (p) => `Escribe el informe completo en \`${p}\` y responde solo con la línea de estado (DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED), tus commits, un resumen de una línea de las pruebas, cualquier duda y la ruta del informe escrita completa (\`${p}\`) — por ella el gate de evidencia y el controlador encuentran tu informe.`,
    ledgerHeader: (feature) => `# Ledger de ejecución — función: ${feature}\n\n<!-- Una línea por evento, añadida por el controlador (nunca reescrita):\n     Preflight: … · Ruling: <qué> — <por qué> — <coste si es erróneo> · Task N: dispatched (base <sha>, model <m>)\n     Task N: fix round R/5 (…) · Task N: minor (deferred): … · Task N: parked — …\n     Task N: review rounds R (las rondas de corrección que llevó, 0 = primera revisión limpia — antes de marcarla) · Task N: complete (commits a..b, review clean)\n     Checkpoint USn: presented → approved -->\n`,
    allDone: "Todas las tareas están hechas — no hay nada para el brief.",
    alreadyDone: (n) => `La tarea ${n} ya está marcada como hecha.`,
  };

module.exports = { text, build, steering, evalsReadme, msg, quality, designWeigh, brief, __link };
