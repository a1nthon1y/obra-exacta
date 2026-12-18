# Metra Perú — estado para continuar

Fecha de corte: 23/10/2026
Última actualización: 18/12/2026 — Fases 0 y 1: alcance 1–2 vs 3–5 explícito en toda la app

## Cambios 18/12/2026 — Fase 1: coherencia de alcance casa 1–2 vs Edificio 3–5

- **Hook central `src/store/modoEdificio.ts`:** `proyectoActivoDe`, `esModoEdificio` y
  `useModoEdificio` derivan el modo de `proyectoActivo !== null` (un id huérfano no
  activa Edificio). Es la única fuente para calculadoras, tarjeta de sugerencia y
  barra de contexto.
- **Siete calculadoras alineadas (`CalcMuros`, `CalcVigas`, `CalcLosa`,
  `CalcCimientos`, `CalcEscalera`, `CalcColumnas`, `CalcZapata`):** con proyecto de
  edificio activo ocultan o deshabilitan “Sugiéreme la medida”, bloquean también
  los handlers (`sugerirMedida`/`aplicarMedida`/`aplicarSugerencia`) y muestran
  `AvisoSoloMetrado` con el recordatorio de usar las medidas del plano. Columnas y
  Zapata abren en “Ya tengo la medida” con la puerta de sugerencia deshabilitada.
- **Defensa central en `PredimensionCard`:** además del condicional de cada página,
  la tarjeta devuelve `null` si `useModoEdificio().esEdificio`; `AvisoSoloMetrado`
  es presentacional y se renderiza condicionado a `esEdificio`.
- **`ProyectoActivoBar`:** indica “Modo Edificio 3–5 · solo metrado con planos”,
  proyecto y piso activo, y agrega salida clara **“Salir a modo casa”**
  (`setProyectoActivo(null)`).
- **Portada y copy:** `App` presenta dos caminos explícitos (“Casa 1–2 pisos ·
  Predimensiona y metra” y “Edificio 3–5 pisos · Metrado con planos”), renombra
  las etapas a “Calculadoras por partida” y actualiza FAQ/título. `Edificio` deja
  explícito que no predimensiona y elimina “Para 1–2 pisos usa las calculadoras
  de casa”; `fcOpciones` cambia “245 · cargas altas / 3 pisos” por “245 · cargas
  altas”; `ModeloWizard`, `ModeloTablero` y `MuroViewer3D` quedan en 1–2 vs 3–5.
- **Pruebas nuevas:** `src/store/modoEdificio.test.ts` (selector puro: sin
  proyecto, proyecto activo, id huérfano) y `src/pages/alcanceCalculadoras.test.tsx`
  (SSR de las 7 calculadoras en ambos modos, bloqueo de Columnas/Zapata, barra con
  salida a modo casa, copy de `Edificio` y dos caminos de la portada).
- **Siguiente:** Fases 2–7 del plan senior (confianza/tests de respaldo y estados,
  plano↔editor, accesibilidad/Modo Obra, cobertura de reglas F0.5, rendimiento/
  offline y validación con ingeniero/legal). No tocar reglas del motor sin
  validación de ingeniero.

Verificado: `npx tsc --noEmit` OK, `npx vitest run` 201/201 (19 archivos),
`npx oxlint src` 0, `npm run build` OK (warning preexistente de chunks >500 kB:
`index` 602.40 kB y `viewerUtils` 571.27 kB). PDF académico local sin trackear.

## Cambios 18/12/2026 — F0.5, UX de confianza y alcance (Fase 0)

**Reglas `2026.12-f0.5` (`reglas-estructurales.json`, `REGLAS.md` actualizado):**

- **Solera vs viga flexural:** en albañilería confinada, la solera sobre muro se
  rige por E.070 Art. 20.4 (h ≥ espesor de losa adyacente y mínimo 20 cm; no se
  aplica L/16 ni L/12). Solo los tramos abiertos sin muro usan viga flexural
  h ≥ L/12 (`viga.divisorDeflexionConfinada = 12`) y derivan a ingeniero.
- **Reacciones por continuidad:** 2 tramos → 0.375 exterior / 0.625 interior;
  3+ tramos → 0.42 / 0.58 (envolvente conservadora). Reglas nuevas en por-validar.
- **Escalera incremental:** se predimensiona antes de cargas; su incremento
  (losa inclinada + escalones, viva hasta 200 kg/m²) entra una sola vez al
  primer paño y tiene balance propio contra las vigas (±1%). La losa base no se
  cuenta dos veces.
- **Azotea accesible:** interruptor `azoteaTransitable` sube la sobrecarga a
  200 kg/m² (`carga.vivaAzoteaAccesible`) y agrega aviso de accesos, parapetos,
  impermeabilización y refuerzo.
- **Densidad de muros con vanos netos:** perfil de suelo derivado (duro S1,
  intermedio S2, blando S3; **manual = S3 conservador**). Se descuentan vanos de
  peso y densidad; solo tramos con longitud neta ≥ 1.20 m cuentan. Aviso de vano
  si ancho > 1.5 m o > 50 % del tramo (`muro.anchoVanoAviso`,
  `muro.fraccionVanoAviso`; altura asumida 2.1 m para metrado).
- **Muros omitibles y vanos:** `DatosCasa.muros = { omitidos, vanos }`;
  `geometria.ts` arma el catálogo de tramos y parte muros en segmentos sólidos
  (`segmentosSolidoMuro`); `EditorMuros` en el tablero permite apagar tramos y
  declarar vanos, con croquis SVG; el wizard y el metrado respetan la selección.
- **Respaldo:** valida `muros` y `azoteaTransitable` (además de `casa`) y sigue
  aceptando formatos anteriores.

**UX/UI de confianza aplicada:**

- **Modelo desactualizado:** si el borrador tiene errores, el visor conserva el
  último modelo válido con banner“Estás viendo el último modelo válido”; metrado
  y PDF quedan deshabilitados (también en handlers) hasta corregir. Al cambiar el
  modelo se resetea `metradoAgregado` para no mostrar “agregado” en falso.
- **Wizard:** errores por paso (`parseoSinMuros`/`parseoSinSuelo`), bloqueo
  visible y accesible, paso actual en móvil, ayuda de paños y zona sísmica. Al
  saltar al tablero se conserva el borrador (`borradorPendiente` en `App`).
- **Confirmaciones** antes de reemplazar con ejemplo o restablecer datos.
- **EditorMuros:** croquis SVG, resaltado por hover/foco sincronizado con la
  lista, etiquetas humanas (“Muro portante · Eje 1”). El 3D/2D usan títulos como
  template string (sin warnings de `<title>`).
- **Metrado y resumen:** estados y textos en español (“Revisión del modelo”,
  “bloqueante(s)”), atajo “Ir al metrado y PDF”, metrado antes de what-if.
- **Modo Obra:** escala tipográfica ampliada; `modelo.css` con estilos de
  croquis, ficha y wizard.

**Alcance vigente (decisión de producto):**

- **Casa 1–2 pisos:** único modo con predimensionado orientativo automático.
- **Edificio 3–5 pisos:** solo **metrado por piso con planos**; no se extiende
  `DatosCasa.pisos` a 3–5 ni se inventan reglas estructurales para edificios.
  La Fase 1 (18/12/2026) bloquea “Sugiéreme” en modo Edificio en todas las
  calculadoras y corrige el copy/nombres de portada, `Edificio`, `fcOpciones` y
  `ProyectoActivoBar`.

Verificado: `npx tsc --noEmit` OK, `npx vitest run` 192/192 (17 archivos),
`npx oxlint src` 0, `npm run build` OK (warning preexistente de chunks >500 kB:
`index` 599.79 kB y `viewerUtils` 571.27 kB). PDF académico local sin trackear.

## Cambios 14/12/2026 — F4 completa: 3D clicable, precarga exacta y escenarios

- **Clic en 3D (`ModeloIsometrico3D.tsx`):** el volumen isométrico acepta
  `seleccion` y `onSeleccion` con el mismo patrón táctil/teclado que el plano
  2D. Son clicables las losas (ahora dibujadas por paño), vigas, columnas,
  muros, cimientos y escalera; el elemento activo se resalta y las líneas
  delgadas tienen una zona de toque transparente. La ficha es la misma que en
  2D y la selección se conserva al cambiar de vista.
- **Precarga exacta por elemento (`src/engine/modelo/precarga.ts`):**
  `fichaElemento` devuelve ahora `precarga` con los valores reales del
  elemento (losa: luz/ancho/espesor; viga: b/h/luz/cantidad/sistema/f’c/recubrimiento;
  columna: b/h/alto/acero/sistema/f’c; muro: largo/alto/espesor; cimiento
  corrido: largo/ancho/profundidad/sobrecimiento; zapata: columna/carga/suelo/lado;
  escalera: altura/ancho/huella/lanza). Es un payload efímero en estado de
  `App`, no se persiste en `localStorage`.
- **Calculadoras (`CalcVigasLosa`, `CalcColumnas`, `CalcMuros`, `CalcCimientos`,
  `CalcZapata`, `CalcEscalera`):** aceptan `precarga` opcional y abren el
  formulario real lleno. Columna y zapata abren directo en modo “medida”;
  `PrecargaAviso` recuerda que los datos vienen del modelo. Al volver con
  la flecha ← se regresa al modelo, no al inicio.
- **“¿Qué cambia si…?” (`src/engine/modelo/escenarios.ts`, `ModeloWhatIf.tsx`):**
  presets generados desde los datos actuales: un piso más (si hay 1), cambiar a
  pórticos, suelo más blando, un paño menos en X y planta 20 % más larga.
  Cada escenario reconstruye el mismo modelo y compara losa, viga, columna,
  cimiento, carga total, densidad de muros y `requiereIngeniero`. Si el
  escenario sale de la envolvente, muestra el motivo y ofrece copiar el brief
  del escenario para el ingeniero antes de comprar.
- **Pruebas:** 190/190. Nuevas: `precarga.test.ts` (geometría y datos exactos
  por tipo, incluida zapata en pórticos y escalera), `escenarios.test.ts`
  (presets, carga, columnas, pórticos, suelo blando y escenario inválido),
  render SSR del 3D con selección y del panel “¿qué cambia si…?”, y asserts de
  precarga en `fichaModelo.test.ts`.

Verificado: `npm test` (190/190), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK; se mantiene el warning de chunk >500 kB por Three.js).

## Cambios 12/12/2026 — Densidad de muros E.070 (no era una “Tabla 2”)

- **Corrección normativa:** E.070 no trae una tabla de densidades. Su **Tabla 2**
  es la de limitaciones de la unidad de albañilería. La densidad mínima está en
  la **fórmula 19.2b**: `ΣL·t / Ap ≥ Z·U·S·N / 56`.
- **Motor nuevo `src/engine/modelo/densidad.ts`:** calcula la densidad en X e Y,
  el mínimo por zona/suelo/pisos y los estados `ok`, `warn` y `bad`. Solo cuenta
  muros con `L ≥ 1.20 m` y usa el espesor efectivo de 0.13 m.
- **Factores E.030 2018:** `Z` 0.10/0.25/0.35/0.45 para zonas 1–4, `U = 1.00`
  para vivienda y `S` de la Tabla 3. El tablero no pregunta el perfil E.030, así
  que se deriva: duro→S1, intermedio/manual→S2, blando→S3. Es un supuesto
  declarado, no un dato del estudio.
- **Chequeo accionable:** `ok` si ambas direcciones cumplen; `warn` si quedan
  entre 90 % y 100 % del mínimo; `bad` si alguna queda por debajo del 90 % o no
  hay muros útiles. Un `bad` ya activa `requiereIngeniero`.
- **Consistencia:** `resumenCargas` usa el mismo helper, así que
  `densidadMurosX/Y` y el chequeo no pueden divergir. El resumen y el brief
  incluyen una fila “Densidad de muros” con X/Y, mínimo y aviso de perfil
  E.030 asumido.
- **Reglas nuevas:** `muro.densidadMinimaDenominador = 56`,
  `muro.longitudMinimaPortante = 1.20`, `muro.densidadAviso = 0.90`,
  `sismo.zonaZ`, `sismo.factorUsoVivienda` y `sismo.factorSuelo`. Versión
  `2026.12-f0.3`; todas en `por-validar`.
- **Limitaciones declaradas:** el modelo asume muros en todos los ejes, no
  descuenta vanos y usa el denominador 56 de E.070 2006. La propuesta 2021 usa
  60; si se adopta, el mínimo baja. Validar con ingeniero.
- **Pruebas:** 174/174. Nuevas: 4 de `densidad.test.ts` (fórmula, franja de
  aviso, incumplimiento y exclusión de muros < 1.2 m), 2 de integración en
  `predimensionar.test.ts` (densidad `ok` y densidad insuficiente `bad`), 1 de
  factores E.030 en `reglas.test.ts` y 1 de la fila de densidad en el resumen.

Verificado: `npm test` (174/174), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK; se mantiene el warning de chunk >500 kB por Three.js).

## Cambios 11/12/2026 — Aviso de deflexión y brief más útil

- **Aviso de deflexión en losa (F1/F4):** nuevas reglas
  `losa.avisoDeflexionEspesor = 22` y `losa.avisoDeflexionLuz = 5.0`. En
  `verificar.ts`, una losa de 22 cm con luz > 5.0 m queda en `warn` (no en
  `bad`): sigue dentro de la tabla práctica de 5.5 m, pero se avisa que E.060
  pediría ~L/20 para losa simplemente apoyada y que el informe de referencia
  usa 25 cm. No cambia `requiereIngeniero`. En albañilería confinada una luz de
  5.25 m ya sale roja por la viga > 5 m; el aviso de losa agrega contexto, no un
  rojo nuevo.
- **Desglose de cargas en el resumen:** `<details>` “De dónde sale la carga”
  muestra losa muerta, losa viva, vigas, muros y columnas, con barras
  proporcionales, totales D/L y carga última. Aclara que la losa muerta usa
  E.020 Anexo 1 e incluye bloques de aligeramiento. Datos tomados de
  `resultado.cargas`; no se recalcula nada en la UI.
- **Brief para el ingeniero:** `textoIngeniero` ahora incluye el desglose de
  cargas y un “CHECKLIST PARA LA REVISIÓN” (estructuración, losa/deflexión,
  vigas, columnas, muros E.070, cimentación/E.050, sismo E.030 y refuerzo).
  El texto copiado y el de WhatsApp son el mismo.
- **Reglas:** versión `2026.12-f0.2`; las dos reglas nuevas siguen en
  `por-validar` y `REGLAS.md` las documenta.
- **Pruebas:** 166/166. Nuevas: aviso de losa a 5.25 m y caso 5.0 m sin aviso;
  asserts del desglose y del checklist en `modeloVista.test.ts`.
- **Pendiente F4 (cerrado el 14/12/2026):** clic en 3D, precarga exacta por
  elemento y “¿qué cambia si…?”. La densidad E.070 se corrigió el 12/12/2026:
  no hay “Tabla 2” de densidades; se usa la fórmula 19.2b.

Verificado: `npm test` (166/166), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK; se mantiene el warning de chunk >500 kB por Three.js).

## Cambios 11/12/2026 — Revisión de `INFORME GUIA ANALISIS 1.pdf`

- **Informe estudiado:** 85 páginas, trabajo académico de Análisis Estructural 1
  (Universidad Continental) sobre una vivienda de 4 niveles en Yaután, Casma.
  No es norma ni diseño firmado. El análisis completo queda en
  `INFORME-GUIA-ANALISIS.md`.
- **Hallazgo principal:** el informe usa 350 kg/m² para una losa aligerada de
  25 cm (E.020, Anexo 1). Nuestro motor calculaba solo el volumen de concreto
  (240 kg/m² a 25 cm), sin bloques de aligeramiento. La carga muerta estaba
  subestimada entre 90 y 150 kg/m².
- **Corrección:** nueva regla `carga.pesoLosaAligerada` (17→280, 20→300,
  22→320, 25→350, 30→420 kg/m²) en `reglas-estructurales.json`, usada por
  `cargas.ts` con interpolación para espesores intermedios. El volumen de
  concreto de `tablas.json` se conserva solo para metrado de materiales.
  Versión de reglas en ese corte: `2026.12-f0.1` (hoy `2026.12-f0.2`).
- **Contraste:** se mantienen la envolvente de 1–2 pisos, la tabla de losa de
  22 cm hasta 5.5 m y la derivación de pórticos a ingeniero. El informe usa
  25 cm para 5.25 m y 30×40 cm para 4 pisos; son referencias más conservadoras,
  no valores adoptados. Tampoco se copiaron sus cargas vivas de “archivo/cuarto
  de proyección”, que son un error de ocupación.
- **Documentación:** `REGLAS.md` y `PLAN-PREDIMENSIONADO.md` actualizados con la
  tabla de E.020. `INFORME-GUIA-ANALISIS.md` resume datos, coincidencias,
  diferencias, debilidades del informe y pendientes.
- **Pruebas:** 165/165. Se actualizaron los valores esperados de
  `cargas.test.ts` (17 cm: 280/480/680 kg/m²) y se agregó la interpolación de
  24 cm (340 kg/m²).

Verificado: `npm test` (165/165), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK; se mantiene el warning de chunk >500 kB por Three.js).

## Cambios 11/12/2026 — Ficha 2D y wizard de entrada (F4 parcial; cerrado el 14/12/2026)

- **Ficha de elemento en el plano 2D:** `PlanoEstructural2D` acepta `seleccion` y
  `onSeleccion`; los paños, vigas, columnas, muros, cimientos y escalera son
  clicables (ratón, Enter o espacio) y se resaltan. La ficha se arma con
  `fichaElemento` (`src/components/fichaModelo.ts`) y se muestra con
  `ModeloFicha.tsx`: medidas, regla aplicada, aviso si el modelo requiere
  ingeniero y botón para abrir la calculadora experta.
- **Contexto al abrir la calculadora:** al pulsar “Abrir calculadora de …” se
  escribe el contexto compartido (`luz`, pisos, sistema, altura, suelo, planta)
  con la luz del elemento seleccionado y se abre la etapa correspondiente. En
  ese corte no precargaba todos los campos exactos; hoy lo hace el payload de
  `src/engine/modelo/precarga.ts` (ver sección del 14/12/2026).
- **Wizard “Predimensiona mi casa”:** `ModeloWizard.tsx` hace tres pasos (casa,
  medidas, suelo/material), valida con `desdeBorrador`, escribe `casa` y abre el
  tablero completo. Siempre se puede saltar a “Prefiero llenar el tablero
  completo”. El deep-link `#casa` sigue abriendo directo el tablero.
- **Entrada desde Inicio:** la tarjeta del modelo ahora ofrece
  “Predimensiona mi casa” (wizard) y “Prefiero el tablero completo”. El nav
  “Mi casa” y los enlaces directos no vuelven a mostrar el wizard.
- **Pulido:** estilos propios en `src/modelo.css` para progreso, pasos,
  acciones, resumen y ficha; en móvil se ocultan las etiquetas de paso y los
  botones se apilan. El 3D era solo lectura en ese corte; el clic con ficha se
  agregó el 14/12/2026 (ver sección superior).
- **Pruebas:** 165 en total. Nuevas: 3 de `fichaModelo.test.ts` (seis tipos,
  cimiento corrido vs zapata, elemento inexistente), 1 de render SSR de
  `ModeloFicha` y 1 de render SSR del wizard.
- **Pendiente F4 (cerrado el 14/12/2026):** clic en 3D, precarga exacta por
  elemento y “¿qué cambia si…?”. La densidad E.070 se corrigió el 12/12/2026:
  no hay “Tabla 2” de densidades; se usa la fórmula 19.2b.

Verificado: `npm test` (165/165), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK).

## Cambios 11/12/2026 — Metrado desde el modelo (F3)

- **Motor puro `src/engine/modelo/metrar.ts`:** `metrarModelo(modelo, resultado)`
  convierte el modelo ya predimensionado en partidas por familia: losas, vigas,
  columnas, muros, cimentación y escalera. Reutiliza `calcLosa`, `calcVigas`,
  `calcColumnas`, `calcMuros`, `calcCimientos`, `calcZapata` y `calcEscalera`;
  no inventa medidas nuevas.
- **Agrupación correcta:** los elementos de la planta se calculan una vez y se
  multiplican por la cantidad de niveles (`modelo.niveles.length`). Cimentación
  y escalera se miden una sola vez. Los materiales se suman antes de redondear,
  igual que en `Mi obra`.
- **Supuestos visibles:** zanja 0.80 m, cimiento ciclópeo 0.50 m, sobrecimiento
  visible 0.30 m, espesor 0.13 m, 10% de vanos en muros, losa con viguetas en la
  dirección corta, acero de vigas con armado típico `3 Ø 1/2"` inferior y una
  escalera por tramo. El metrado no incluye acabados, instalaciones ni
  movimiento de tierras adicional.
- **Zapata alineada con el modelo:** `ParamsZapata` acepta un `lado` opcional y
  `dimensionarZapata` lo respeta como mínimo, sin reducir nunca el área de
  equilibrio. `metrar.ts` pasa `cimiento.ancho`, así el metrado no subestima las
  zapatas pequeñas que el modelo elevó al mínimo de vivienda (0.90 m).
- **UI `src/components/ModeloMetrado.tsx`:** resumen de materiales distintos y
  partidas desplegables, supuestos, avisos, errores y acciones. Si el modelo
  `requiereIngeniero`, el botón primario es **copiar datos para el ingeniero**;
  agregar la estimación a Mi obra queda como acción secundaria con aviso rojo.
- **Mi obra sin duplicados:** nueva acción `reemplazarPartidasModelo` retira las
  partidas con id `modelo-*` y agrega las nuevas en bloque. Las partidas
  manuales del usuario no se tocan. “Agregar/actualizar metrado” es idempotente.
- **PDF:** `ModeloCasa` descarga un reporte con las partidas consolidadas, los
  supuestos y el sello orientativo, sin precios; el presupuesto se sigue viendo
  en Mi obra con los precios del usuario.
- **Pruebas:** 160 en total. Nuevas: 5 de `metrar.test.ts` (familias, materiales
  del catálogo, dos pisos, confinada vs pórticos, escalera y sello de ingeniero),
  1 de `calc.test.ts` para el lado adoptado de zapata y 1 de render SSR de
  `ModeloMetrado`.
- **Pendiente F3/F4:** clic elemento → ficha, edición por elemento, wizard
  “Predimensiona mi casa” y pulido móvil/escritorio. La densidad de muros E.070
  sigue informativa hasta digitalizar su Tabla 2.

Verificado: `npm test` (160/160), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK).

## Cambios 11/12/2026 — Modelo de casa completo (F2)

- **Página `src/pages/ModeloCasa.tsx`:** entrada desde Inicio (“Modelo de mi
  casa completa”), deep-links `#casa` / `#modelo`, pestaña propia en el nav
  inferior y título de pestaña. El tablero escribe `DatosCasa` en `obraStore`
  (`casa`, `setCasa`, `limpiarCasa`); el `ModeloEstructural` se deriva en la
  página con `crearModelo` + `predimensionarModelo`, sin persistir una segunda
  fuente de verdad.
- **Tablero (`ModeloTablero.tsx`):** nombre, 1–2 pisos, confinada/pórticos,
  largo/ancho, paños X/Y, altura, suelo y q_adm, zona sísmica, f'c y escalera.
  Usa textos intermedios para que borrar un campo no lo convierta en cero; si
  hay error conserva el último modelo válido y muestra la lista de correcciones.
- **Plano 2D (`PlanoEstructural2D.tsx`):** SVG con ejes, paños, dirección de
  viguetas, vigas, columnas a escala de sección, muros, cimentación (corrido o
  zapatas), escalera, cotas por paño y cota general. Sello ORIENTATIVO.
- **Volumen 3D (`ModeloIsometrico3D.tsx`):** SVG isométrico liviano, sin
  Three.js, con cimiento, escalera, muros translúcidos, columnas, losas, vigas,
  niveles y etiquetas. Altura exagerada 1.6× para lectura; no es escala real.
- **Resumen (`ModeloResumen.tsx`):** área, carga de servicio y última, medidas
  agrupadas, conteo y detalle de chequeos, reglas aplicadas, texto para
  ingeniero con copiar/WhatsApp y botón para llevar luz/contexto a las
  calculadoras. Si `requiereIngeniero`, el primer botón es copiar datos, no
  comprar material.
- **Respaldo:** `serializarRespaldo` incluye `casa`; los respaldos anteriores
  sin `casa` siguen siendo válidos. `MiObra` exporta también `contexto` y
  `casa`. `respaldo.test.ts` cubre round-trip, compatibilidad y modelo dañado.
- **Pruebas:** 153 en total. Nuevas: 6 de `modeloVista` (parser, resumen,
  conteo y texto), 3 de render SSR de plano/3D/resumen y 3 de respaldo con
  `casa`. Se mantiene el invariante de las calculadoras reales.
- **Decisiones F2:** 3D como vista del modelo (no fuente de verdad); SVG
  determinista en vez de Three.js; el metrado automático queda para F3; todavía
  no hay clic elemento → ficha ni wizard de entrada.

Verificado: `npm test` (153/153), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK).

## Cambios 09/12/2026 — Reglas estructurales + motor de sistema (F0/F1)

- **Matriz de reglas con fuente:** `src/engine/reglas/reglas-estructurales.json`
  (versión `2026.12-f0`) declara `valor`, `unidad`, `fuente`, `norma` y `estado`
  para cada constante. Ninguna está validada aún: todas en `por-validar`.
  `reglas.ts` expone acceso tipado por familia (`CARGA`, `LOSA`, `VIGA`,
  `COLUMNA`, `MURO`, `CIMIENTO`, `ESCALERA`, `ENVOLVENTE`, `SUELO`),
  `validarReglas()` y `VERSION_REGLAS`. `REGLAS.md` es la matriz legible para
  revisión de un ingeniero.
- **Modelo único (`src/engine/modelo/`):** `tipos.ts` define `DatosCasa` y
  `ModeloEstructural` (ejes, paños, columnas, vigas, muros, cimientos,
  escalera, niveles). `geometria.ts` genera el modelo rectangular regular:
  áreas tributarias por medias luces, viguetas en el lado corto y solo las
  vigas perpendiculares reciben losa. `cargas.ts` separa muerta/viva (E.020)
  y pesos propios.
- **Motor F1:** `predimensionar.ts` calcula en orden topológico
  losa → viga → columna/muro → cimiento. Unifica el peralte por línea de eje,
  acumula reacciones por nivel, dimensiona columnas de confinamiento con E.070
  o de pórticos con `Ag ≥ Pu/(0.25 f'c)`, y reparte la carga al cimiento
  corrido o a la zapata. `verificar.ts` agrega chequeos de losa, viga, columna,
  muro, cimiento, regularidad, densidad de muros (informativa) y balance de
  losa (±1%).
- **Valores clave:** losa 17/22/25/30 cm según luz de vigueta; viga confinada
  `h = max(20, ceil(L/16/5)*5)`; viga de pórticos `h ≥ L/12` y mínimo 40;
  columnas confinadas 13×25 / 13×30; cimiento corrido 0.50–0.90 m; zapata
  0.90–2.50 m; `q_adm` referencial 0.80/1.20/2.00 kg/cm².
- **Envolvente:** 3+ pisos, pórticos, suelo blando, planta muy alargada,
  paños muy desiguales, luz > 5 m (confinada), losa > 7.5 m y muro H/e > 20
  devuelven `requiereIngeniero: true` con motivos. La densidad de muros E.070
  queda informativa hasta digitalizar su Tabla 2.
- **Pruebas:** 141 en total; 32 nuevas en `reglas.test.ts`, `geometria.test.ts`,
  `cargas.test.ts` y `predimensionar.test.ts`. Incluyen modelos golden
  (8×8, 8×10, 5×5, 6×6), balance de losa, escalera, pórticos, suelo blando y
  el invariante de que las medidas del modelo pasan las calculadoras reales
  sin avisos `bad`.

Verificado: `npm test` (141/141), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK).

## Cambios 09/12/2026 — Predimensionado compartido

- **Contexto único (`src/engine/predimensionar.ts`):** `ContextoPredimension`
  (pisos 1–2, sistema, luz, altura de piso, suelo/pa) + `CONTEXTO_PREDIMENSION_INICIAL`.
  Vive en `obraStore` (`contexto`, `setContexto`, `limpiarContexto`), se guarda
  con la obra y viaja en el respaldo JSON (opcional para respaldos viejos).
- **Motor nuevo:** `predimensionarColumna`, `predimensionarViga`,
  `predimensionarLosa`, `predimensionarMuro`, `predimensionarCimiento`,
  `predimensionarEscalera`, `predimensionarZapata`, más `derivarCantidades(planta)`
  (columnas/vigas/m² losa/ml muro/ml cimiento desde los ejes).
  Columnas y zapata reutilizan `sugerir.ts`; no se duplican reglas.
- **Reglas (orientativas, para casa de 1–2 pisos):**
  viga solera de 13 cm con h ≥ L/16 (mín. 20); losa por tabla de luz de vigueta;
  muro de soga KK18 con esbeltez ≤ 20; cimiento de 0.50–0.90 m (B = carga /
  presión admisible, zanja 0.80, sobrecimiento 0.15); escalera con Blondel y
  huella 25–28. Fuera de la envolvente (pórticos, luz > 5 m, suelo blando,
  losa > 7.5 m, muro > 2.6 m, escalera > 3.5 m) devuelve
  `requiereIngeniero: true` con el motivo.
- **UI:** `PredimensionCard` (tarjeta compartida "Sugiéreme la medida" +
  "Usar estas medidas") en Cimientos, Muros, Vigas, Losa y Escalera. Precarga el
  formulario y no calcula ni guarda hasta que el usuario confirma. Columnas y
  Zapata ahora inicializan luz/pisos/sistema/suelo desde el contexto y lo
  escriben al aplicar; así el mismo dato alimenta todas las calculadoras.
- **Pruebas:** 109. Nuevas 21 en `predimensionar.test.ts` (incluido el invariante
  "si `requiereIngeniero === false`, correr la calculadora real no produce
  ningún aviso `bad`") y 3 en `respaldo.test.ts` (round-trip, respaldo viejo y
  contexto dañado).

Verificado: `npm test` (109/109), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK).

## Cambios 09/12/2026 — Huella mínima 25 cm (escalera)

- **UI (`CalcEscalera.tsx`):** el selector de huella pasa a 6 opciones:
  Automática 27 · **25 cm (mín.)** · 26 · 27 · 28 · **Otra medida**. Al elegir
  "Otra medida" aparece un campo numérico libre (`huellaOtra`, default 25) para
  escribir cualquier valor; el visor 3D y el plano 2D se actualizan al instante.
- **Motor (`calc.ts`):** la huella `auto` sigue siendo 27 cm. Se valida que sea un
  número > 0 (si no, error legible) y se agregó el chequeo normativo:
  `hu < 25` → aviso rojo (mínimo 0.25 m, RNE A.010 Art. 29 / A.020 Art. 15);
  `hu > 35` → aviso de huella muy profunda. El paso 1 del desglose muestra
  "Huella mínima normativa: 25 cm → cumple / NO cumple".
- **Visor (`EscaleraViewer3D.tsx`):** la pestaña Referencia ahora dice huella 25–28 cm
  y explica que nunca debe bajar de 25 cm.
- **Landing:** `public/calculadora-de-escalera/index.html` suma la fila
  "Huella (H) mín. 25 cm" y el FAQ de Blondel cita 25–28 cm.
- **Pruebas:** 85. Nuevas: 25 cm → 15 huellas y 3.75 m; Blondel y 35.0° con 25 cm;
  24 cm se marca como incumplimiento; huella 0 devuelve error; 30 cm alarga el
  desarrollo y gasta más concreto que 25 cm.

Verificado: `npm test` (85/85), `npx tsc -b`, `npx oxlint src` (0), `npm run build` (OK).

## Cambios 12/11/2026 — Escritorio + SEO

**Vista de escritorio (≥1024 px, móvil intacto):**
- `src/desktop.css` nuevo con media queries; `index.css` NO se tocó (Latin-1/CR).
- Shell de 1140 px, grilla de etapas a 4 columnas, calculadoras a 2 columnas
  (formulario+avisos+resultado | visor sticky), nav inferior como pastilla flotante.
- `<main>` recibe clase `main-calc` cuando hay calculadora abierta;
  `ProyectoActivoBar` ganó clase `proyecto-bar`.
- Verificado con Playwright a 1440 px: 4 columnas en etapas, 2 columnas en calculadoras
  (`form x=182 / viewer x=734`), móvil a 375 px sin cambios (`grid: none`).
- Pensado para Play Store: la vista móvil es la que se empaqueta como TWA.

**SEO — landings estáticas:**
- 9 landings en `public/calculadora-de-*/index.html` + `public/landings.css`
  (cemento, cimientos, zapatas, ladrillos, columnas, vigas, losa-aligerada, escalera,
  acabados). Sin JS, con tablas Capeco reales del motor, FAQ + JSON-LD propio,
  OG/Twitter y canonical con barra final.
- Deep-links: `App.tsx` lee `location.hash` al montar y en `hashchange`
  (`#muros` abre la calculadora de muros; `#mi-obra` abre Mi obra).
- Footer de Inicio enlaza las 9 landings; sitemap.xml con las 10 URLs;
  Vercel sirve las landings directo (filesystem > rewrite). No se cambió `sw.js`:
  las navegaciones ya son network-first.
- Detalle en `PRODUCCION.md` → "Landings SEO por calculadora".

Verificado: `npm test` (80/80), `npx tsc --noEmit` (OK), `npx oxlint src` (0),
`npm run build` (OK, JS inicial 420.17 kB; el chunk >500 kB sigue siendo Three.js
diferido). Las landings y `landings.css` quedan en `dist/`.

Mantener en mente: si cambia una dosificación en `tablas.json`, actualizar la tabla de
la landing correspondiente (son HTML estáticos).

## Rebrand 03/11/2026 — Metra Perú

- Marca pública: **Metra Perú** (`https://metraperu.com/`), posicionada como “de tu plano a
  la ferretería”. El nombre anterior queda solo en notas históricas y en la compatibilidad
  de respaldos.
- Nuevo diferenciador de producto: **lista de compra con checkmarks y avance** en `Mi obra`,
  incluida en WhatsApp y en el respaldo JSON.
- Nuevo **Modo obra**: alto contraste, letras y controles más grandes, y menos contenido
  SEO en pantalla. Se activa desde el header y se recuerda en `localStorage`.
- `localStorage` migra automáticamente de `obra-exacta-v1` a `metra-peru-v1`.
- Los respaldos nuevos usan `"app": "metra-peru"` y archivo `metra-peru-AAAA-MM-DD.json`;
  los respaldos antiguos con `"app": "obra-exacta"` se siguen importando.
- Iconos, favicon, OG image, manifest, service worker, PDF y metadatos actualizados.

## Cambios 26/10/2026 — P0 de revisión técnica

- **Acero con unidad correcta:** `cant` de un material va siempre en la unidad del
  catálogo (varilla, bolsa, m³, kg). Antes el fierro se guardaba en kg con unidad
  "varilla 9 m", y "Mi Obra" cotizaba 88 kg como 88 varillas (~12× el subtotal real).
- **Consolidado separado y probado:** `totalizarObra` vive en `src/store/totalizar.ts` y
  detecta partidas antiguas guardadas con el acero en kg (usa `comprar`, que siempre
  estuvo en varillas). `src/store/catalogo.ts` centraliza el catálogo.
- **Citas corregidas:** se quitó "E.060 Art. 15.2.2/15.2.3" (cimiento), "E.070 cláusula
  5.3" (pandereta) y el "0.50 m (RNE E.050 / Sencico)". Ahora se distingue norma de
  práctica de obra.
- **Alambre:** el catálogo decía "N°8" y el cálculo pide N°16. Corregido el nombre.
- **Pruebas dentro del proyecto:** `npm test` (Vitest). 9 pruebas: unidad de compra de
  todos los materiales, acero en varillas, suma antes de redondear, datos antiguos y
  avisos normativos.

Verificado: `npm test` (9/9), `npx oxlint src` (0), `npm run build` (OK, aviso de chunk
por Three.js sin cambios).

## Cambios 26/10/2026 — P1 de revisión técnica

- **Confinada vs pórticos:** columnas de albañilería confinada ya no se comparan con la
  sección 25×25 ni con la cuantía de 1% de E.060. Se exige el espesor del muro (13 cm en
  soga) y el mínimo de 4 varillas de 3/8" de E.070. En pórticos se mantiene 25 cm y la
  cuantía 1%–6% (con aviso sobre el 4% práctico). Los estribos de confinada van @10 cm en
  los extremos y @20 cm al centro; en pórticos rige 8 db.
- **Sugeridor de columnas:** `sugerirColumna` devuelve 13×25 (1 piso) y 13×30 (2 pisos,
  luz 4–5 m) con 4 varillas, en vez de 25×25 con 5/8". Los supuestos ya no prometen el 1%.
  Se agregó "muros que no sean de soga" a lo que no cubre.
- **f'c mínimo por elemento:** pórticos < 210 es error; confinada < 175, vigas, losa y
  escalera < 210 y zapata < 175 son advertencias.
- **Recubrimiento de zapata:** 7.5 cm (concreto vaciado contra el terreno). Antes 5 cm.
- **Losa aligerada:** el espesor automático se calcula con la luz de la vigueta (`largo`),
  no con la dimensión mayor del paño. Se agregó la malla de temperatura Ø 1/4" @ 25 cm
  (~8 m/m²), que antes no se metraba.
- **Lenguaje:** "capataz/maestro" reemplazado por "maestro de obra" para cantidades y
  "ingeniero colegiado" para estructura (README, App, Resultado, MiObra, avisos del motor).
  También se corrigió la ficha del visor de columnas ("ni 15 cm en los extremos").
- **Pruebas:** 21 en total. Nuevas: confinada sin falso aviso de cuantía, rechazo de
  columna más angosta que el muro, pórtico 20×20, f'c por sistema, luz de vigueta en losa,
  malla de temperatura, recubrimiento de zapata y f'c bajo en cada elemento.

Verificado: `npm test` (21/21), `npx tsc --noEmit`, `npx oxlint src` (0), `npm run build`
(OK, 1,035.77 kB, mismo aviso de chunk). Playwright (temporal): sugerencia 13 × 25,
resultado de confinada sin aviso de cuantía, losa con malla de temperatura y edición de
la expectativa de `sugerir-edificio`.

## Cambios 27/10/2026 — Correcciones P0/P1 de la revisión civil (RNE/Capeco)

### P0 — Cimientos, contrapiso, zapata

**Cimientos (`src/engine/calc.ts`, `types.ts`, `CalcCimientos.tsx`, `CimientoViewer3D.tsx`, `CimientoCorte2D.tsx`)**
- `ParamsCimientos` acepta ahora `altoCimiento` (m, opcional, default 0.50) separado de `prof` (profundidad de excavación). Antes `volCimiento = largo × ancho × prof` llenaba toda la zanja de concreto ciclópeo, sobreestimando cemento.
- Volumen de cimiento = `largo × ancho × altoCimiento`; excavación = `largo × ancho × prof` (sin cambios).
- El sobrecimiento sube desde la cabeza del cimiento hasta la altura visible: altura total = `prof − altoCimiento + alto`. Su volumen y cemento se calculan sobre esa altura total; el encofrado solo cubre la parte visible (`largo × alto × 2`).
- El visor 3D dibuja el cimiento en el fondo de la zanja, el relleno sobre él y el sobrecimiento desde la cabeza del cimiento; el plano 2D acota profundidad de zanja, altura de cimiento y altura de sobrecimiento.
- Nuevo aviso: cimiento menor a 0.30 m; sobrecimiento enterrado > 0.50 m.

**Contrapiso (`src/engine/calc.ts`, `catalogo.json`, `CalcAcabados.tsx`)**
- Si `eContra < 8 cm`: mortero 1:5 sin piedra (la piedra mediana 3"–4" no cabe); si ≥ 8 cm: concreto 1:8 + 25% PM como antes.
- Catálogo: agregados `arena_fina` (tarrajeo), `pegamento_ceramico` (~4.5 kg/m², bolsa 25 kg) y `fragua` (~0.5 kg/m²). El tarrajeo usa `arena_fina`; el contrapiso usa `arena_gruesa` solo si lleva piedra.
- Resumen y lista de compras incluyen pegamento y fragua cuando hay piso cerámico.
- Aviso: "Contrapiso de X cm: se calcula con mortero 1:5 sin piedra..."

**Zapata aislada (`src/engine/calc.ts`)**
- `dimensionarZapata` y `calcZapata` mayoran la carga 10% por peso propio y relleno (`MAYORACION_ZAPATA = 1.10`) antes de hallar el área y el lado. El texto de `pasos` ya no dice "agreguele ~10%", sino que informa que está incluido.
- Lado de ejemplo con carga 15 tn y pa 1.2: pasa de 1.15 m a 1.20 m.

### P1 — Citas, umbrales, vigas, losa, muros, acabados, columnas

**Citas y umbrales normativos**
- Muros: cita de esbeltez corregida de "E.070 Art. 19.1.b" a "19.1.a".
- Escalera: Blondel acepta 60–64 cm (era 60–65); contrahuella máxima 0.18 m (era 0.195); ancho mínimo 0.90 m entre muros (0.80 m solo si un lado está abierto, RNE A.020 Art. 15.1).

**Vigas (`src/engine/calc.ts`, `types.ts`, `CalcVigasLosa.tsx`, `VigaViewer3D.tsx`)**
- Nuevo `sis` ('confinada' | 'porticos', default 'confinada'): en pórticos se rechaza base < 25 cm y b/h < 0.3 (E.060); en confinada no se exige 25 cm (el ancho suele ser el del muro, 13 cm).
- Nuevo `espesorLosa` (cm): se descuenta del hormigón y del encofrado lateral (`hUtil = h − espesorLosa`); el visor dibuja la losa de compresión sobre la viga.
- `d` efectivo mejora a `h − rec − Øestribo − Øbarra/2` para el As,mín de E.060.
- Estribo bajo la losa usa `hUtil`.

**Losa aligerada (`src/engine/tablas.json`, `src/engine/calc.ts`, `src/engine/calc.test.ts`)**
- Espesor automático: 5.5 m → 22 cm (L/25), tabla `volumenConcretoLosa` agrega `"22": 0.0925`.
- Viguetas: `floor(ancho / 0.40) + 1` (una en cada borde; antes `ceil`, que en 4.0 m daba 10 y ahora da 11). → Corregido el 30/10: ver sección siguiente (con 4.20 m el `floor` dejaba 0.42 m entre ejes).

**Muros (`src/engine/calc.ts`)**
- Se usa siempre la fórmula geométrica `1 ÷ [(cara + junta) × (alto + junta)]` para `und/m²` (se elimina el salto tabla/fórmula); la tabla de Capeco queda solo como referencia de mortero.
- Aviso para pandereta: el mortero puede ser 1.5–2× el del KK18; subir desperdicio de mezcla.

**Columnas (`src/engine/sugerir.ts`, `src/pages/CalcColumnas.tsx`)**
- 2 pisos, luz 4–5 m: sugiere 13 × 30 con 6 Ø 3/8" (2 por capa) en vez de 4 Ø 1/2" (no constructible en una capa de 13 cm).
- Al cambiar el sistema a "Entre muros (confinada)" el recubrimiento por defecto pasa a 2 cm (con 4 cm una columna de 13 cm no es construible); en pórticos se mantiene 4 cm.

### Pruebas agregadas
- `calc.test.ts`: cimientos con cimiento separado (menos cemento que llenar la zanja), error si cimiento > zanja; contrapiso 4 cm sin piedra mediana y con arena_fina; contrapiso 10 cm con piedra mediana, pegamento y fragua; zapata lado 1.20 m con 10% de sobrecarga; vigas con losa (menos hormigón y encofrado 0.45 m), pórtico base < 25 cm rechaza, confinada no, fórmula de `d`; muros KK18 cabeza ~65.7 und/m² por fórmula, aviso de pandereta; losa 5.5 m → 22 cm, 4.0 m ancho → 11 viguetas, factor 0.0925; escalera ancho < 0.90 m, contrahuella > 0.18 m, Blondel 60–64 cm.
- `sugerir.test.ts`: 2 pisos 4.5 m espera nVar 6, dVar '3/8'.

### Verificación
```
npm test        → 38 passed (3 files)
npx tsc --noEmit → OK
npx oxlint src   → OK (0 errores)
npm run build    → OK (vite build, mismo aviso de chunk >500 kB por Three.js)
```

Pendiente de validación con ingeniero: fórmula de As,mín de vigas (se dejó 0.7√f'c/fy y
hay que confirmarla contra la edición impresa de E.060).
→ Cerrado el 30/10: `As,mín = 0.7·√f'c/fy · b · d` coincide con E.060 2009, num. 11.1.2.


## Cambios 30/10/2026 — P0 de la revisión civil

- **Viguetas:** `nViguetas = ceil(ancho/0.40 − ε) + 1` (antes `floor`). Con 4.20 m daba
  11 viguetas @ 0.42 m, fuera del máximo de 0.40 m; ahora da 12 @ 0.38 m. El paso muestra
  la separación real.
- **Escalera:** nuevo input `lanza` (cm, default 15, rango usual 12–20). Antes la losa se
  fijaba en 25 cm y sobreestimaba el concreto ~31% (2.8 m × 1.0 m: 1.75 → 1.21 m³). El
  visor 3D y el plano 2D usan el espesor ingresado.
- **Columnas de confinamiento:** se agrega el peralte mínimo de 15 cm (E.070 Art. 20.5; la
  propuesta 2019 pide 25 cm). Una 13×13 ya no pasa.
- **Cita de acero:** E.070 exige 4 barras como mínimo y deja el diámetro al diseño. Se dejó
  de afirmar que el Ø 3/8" es obligatorio; 4 Ø 1/2" se menciona como propuesta 2019.
- **Sugeridor de zapata:** `suelo='blando'` y `sis='porticos'` ahora devuelven
  `requiereIngeniero: true`, coherente con su lista `noAplica`.
- **Vigas:** el aviso de acero inferior insuficiente ya no se duplica.
- **Zapata:** el 10% de mayoración se documenta como criterio práctico, no como exigencia
  de E.050.
- **Pruebas:** 51 en total. Nuevas: losa 4.20 m y separación ≤ 0.40 m, columna 13×13 /
  13×25, cita de 4 barras, lanza 12 vs 20 cm, aviso fuera de rango, aviso único en vigas,
  zapata blando/pórticos y 10% sin E.050.

Verificado: `npm test` (51/51), `npx oxlint src` (0), `npm run build` (OK, mismo aviso de
chunk por Three.js).

### P1 — acero, f'c, losa y zapata (30/10/2026)

- **Plan de corte de acero:** nuevo `varillasDe9m(cantidad, largo)`, que compra por piezas
  (`floor(8.7/largo)` por varilla) en vez de por longitud total. En vigas de 4.5 m el
  desperdicio real es ~45% y antes se compraba ~42% menos. Aplicado a vigas, columnas,
  viguetas/bastones de losa y longitudinales de escalera.
- **Estribos de viga:** zona de confinamiento `2·h` (E.060), antes `2·d`.
- **f'c bajo mínimo:** ahora es `bad` (pide confirmación al guardar) en vigas, losa y
  escalera (<210) y zapata (<175); antes era solo advertencia.
- **Losa:** el selector manual incluye 22 cm (la tabla automática ya lo usaba).
- **Zapata:** barras con separación ≤ 0.20 m (`ceil(L/0.20)+1`; antes daba ~21 cm) y el
  aviso aclara que es predimensionado de área (no verifica punzonamiento, corte ni flexión).
- **Blondel:** textos unificados en 60–64 cm (el paso decía 60–65).
- **Pruebas:** 54. Nuevas: plan de corte en viga de 4.5 m, f'c como error, 7+7 barras en
  zapata de 1.20 m y aviso de punzonamiento.

Verificado: `npm test` (54/54), `npx oxlint src` (0), `npm run build` (OK).

### Escalera n−1 y solado de zapata (30/10/2026)

- **Escalera:** se separan contrahuellas y huellas. Con `n` contrahuellas el piso
  superior hace de última huella, así que el desarrollo es `(n−1)·hu` y el cuerpo
  escalonado tiene `n−1` triángulos. La lanza corre paralela a la línea de narices
  (`L = (n−1)·√(hu²+ch²)`), no de piso a piso. Para 2.8 m: 16 contrahuellas,
  15 huellas y 4.05 m (antes 4.32 m); el concreto baja ~6%. Visor 3D y plano 2D
  actualizados (última contrahuella al piso superior).
- **Solado de zapata:** 5 cm de concreto simple 1:10, 10 cm por lado, con cemento y
  hormigón en el metrado. Para 4 zapatas de 1.20 m: 0.392 m³ (≈1.3 bolsas + 0.35 m³
  de hormigón). Nueva dosificación `solado` en `tablas.json`.
- **Pruebas:** 56. Nuevas: 16/15 huellas y 4.05 m; solado de 0.392 m³ y material
  `hormigon`.

Verificado: `npm test` (56/56), `npx oxlint src` (0), `npm run build` (OK).

## Cambios 02/11/2026 — P1 de metrado (5 arreglos)

- **Estribos de viga confinada:** la viga de una solera ya no usa el `d/4` de
  pórtico. En `sis='confinada'` va el detalle usual 1@5, @10 en los extremos y
  @20 al centro; en `sis='porticos'` se mantiene E.060 (`d/4`, 8db, 20 cm y
  `d/2` en el resto). Para una solera 13×25 de 4.5 m los estribos bajan de 6 a 4
  varillas de 3/8".
- **Contrapiso ≥ 8 cm:** el agregado del concreto 1:8 + 25% piedra mediana se
  compra como `hormigon` (arena + grava), no como `arena_gruesa`. Se agrega
  `piedra_mediana` y el resumen/pasos muestran “Hormigón”. El contrapiso delgado
  (< 8 cm) sigue con mortero 1:5 y `arena_gruesa`.
- **Escalera:** `n = ceil(altura/0.18)` para que la contrahuella nunca supere
  18 cm. Antes con 3.30 m daba 18 contrahuellas de 18.3 cm; ahora da 19 de
  17.4 cm. El visor 3D usa el mismo criterio.
- **Plan de corte en zapata y escalera:** la zapata compra varillas por piezas
  (`varillasDe9m`) en vez de por longitud total; una zapata de 2.50 m pasa de 8
  a 10 varillas de 1/2" (3 piezas por barra). Los longitudinales de escalera
  suman 0.50 m de anclaje antes de aplicar el plan de corte.
- **Cimientos:** la UI ya no envía `altoCimiento=0.5` por defecto; si el campo
  queda vacío, el motor usa `min(0.50, prof)` y el visor muestra ese valor. Se
  aclara que la altura del sobrecimiento es la parte visible sobre el terreno y
  se rechaza `esp <= 0`. También se corrigió el `onFocus` del campo.
- **Pruebas:** 62 en total (54 en `calc.test.ts`). Nuevas: estribos de solera
  contra pórtico, contrapiso 10 cm con `hormigon` y sin `arena_gruesa`,
  contrahuella ≤ 18 cm en 2.4/2.6/2.8/2.9/3.3 m, plan de corte de zapata de
  2.50 m, anclaje y plan de corte en escalera, default de cimiento con
  `prof=0.4` y rechazo de `esp=0`.

Verificado: `npm test` (62/62), `npx oxlint src` (0), `npm run build` (OK,
1,046.31 kB, mismo aviso de chunk por Three.js).

## Cambios 02/11/2026 — Respaldo completo en JSON

- **Nuevo `src/store/respaldo.ts`:** arma un respaldo con marca (`app:
  "obra-exacta"`), versión (`schema: 1`), fecha y todos los datos: etapas,
  precios propios, proyectos, proyecto activo y piso activo.
- **Importación validada:** revisa JSON, marca/versión, partidas, materiales,
  precios y proyectos antes de tocar el store. Acepta una obra vacía (0
  partidas), que es el caso de restaurar en un teléfono nuevo. También acepta
  archivos con BOM, típicos de WhatsApp/Windows.
- **Store:** `ObraDatos` y la acción `cargarRespaldo` reemplazan la obra actual.
  La importación pide confirmación si ya hay partidas, proyectos o precios.
- **Mi Obra:** botones “Descargar respaldo” e “Importar respaldo” en la vista
  normal; el botón de importar también aparece en el estado vacío. El archivo
  se descarga como `obra-exacta-AAAA-MM-DD.json`.
- **Pruebas:** 71 en total (4 archivos). Nuevas en `respaldo.test.ts`: round-trip
  completo, obra vacía, BOM, JSON inválido, app/versión incorrectas, partida
  dañada, precio no numérico, proyecto activo inexistente y nombre de archivo.

Verificado: `npm test` (71/71), `npx oxlint src` (0), `npm run build` (OK,
1,051.57 kB, mismo aviso de chunk por Three.js).

## Cambios 02/11/2026 — Mover y copiar partidas por piso

- **Nuevo `src/store/organizar.ts`:** funciones puras `moverEtapa` y
  `copiarEtapaAPisos`. Mover ajusta el piso al rango del proyecto (1..pisos) y
  Casa limpia `proyectoId`/`piso`. Copiar crea una partida por piso, conserva la
  original, elimina duplicados y no vuelve a crear el piso donde ya estaba.
- **Store:** nuevas acciones `moverEtapa` y `copiarEtapaAPisos`; el respaldo JSON
  conserva estas ubicaciones sin cambios.
- **Mi Obra:** tarjeta “Organizar partidas por piso” con selector de partida,
  proyecto destino y piso; botones “Mover” y “Copiar a todos los pisos”. Al
  terminar, el filtro salta al destino para ver el resultado.
- **Pruebas:** 78 en total (5 archivos). `organizar.test.ts` cubre mover a
  proyecto, mover a Casa, índices/proyectos inexistentes, copia por piso, no
  duplicar el piso de origen, listas con duplicados/fuera de rango y errores.

Verificado: `npm test` (78/78), `npx oxlint src` (0), `npm run build` (OK,
1,055.36 kB, mismo aviso de chunk por Three.js).

## Cambios 02/11/2026 — Carga diferida de los visores 3D

- **Nuevo `src/components/ViewerCargando.tsx`:** fallback con el mismo marco del
  visor mientras se descarga su código; no bloquea el formulario ni el cálculo.
- **Visores bajo demanda:** Cimientos, Muros, Escalera, Columnas, Vigas, Losa y
  Zapata pasan a `React.lazy` + `Suspense`. Three.js y `viewerUtils` ya no se
  descargan al abrir la app, solo al entrar a una calculadora con visor.
- **Resultado del build:** el JS inicial baja de `1,055.36 kB` a `405.05 kB`
  (`114.50 kB` gzip). Three.js queda en un chunk compartido de `571.27 kB` que
  se carga aparte; los visores individuales pesan entre `7.59` y `18.68 kB`.
- **Pruebas:** 78/78 sin cambios; la carga diferida se validó con `tsc`,
  `oxlint` y el build de producción.

Verificado: `npm test` (78/78), `npx oxlint src` (0), `npm run build` (OK,
JS inicial `405.05 kB`; el aviso de chunk >500 kB ahora corresponde al chunk
diferido de Three.js).


## Estado actual

La app está estable y compila. El flujo principal ya cubre:

- Cálculo por etapas: cimientos → zapata → muros → columnas → vigas → losa → escalera → acabados.
- Zapata con dos modos: "Ya tengo la medida" y "Sugiéreme".
- Zapata estima la carga con el paño entre columnas, número de pisos y posición de la columna.
- Sección **Edificio 3–5 pisos** con proyectos, piso activo, checklists y derivación a ingeniero.
- Cada partida guarda `proyectoId`, `proyectoNombre` y `piso`.
- **Mi Obra** filtra por obra, casa, proyecto o piso; totales, PDF y WhatsApp respetan el filtro.
- **Respaldo completo:** Mi Obra descarga/importa un JSON con partidas, precios y proyectos; la importación también está disponible cuando aún no hay partidas.
- **Organizar partidas:** desde Mi Obra se puede mover una partida a otro proyecto/piso o copiarla a todos los pisos de un proyecto.
- **Visores 3D diferidos:** el código de Three.js se descarga solo al abrir una calculadora con visor; el resto de la app arranca más liviano.
- Los proyectos solo se eliminan cuando están vacíos.
- **Bloqueo de “Sugiéreme” en edificios:** con un proyecto de 3–5 pisos activo, Columnas y
  Zapata abren directamente en “Ya tengo la medida”, muestran un aviso rojo y no permiten
  pedir una medida usual. El visor espera las medidas del plano antes de mostrar una geometría.
- **Contexto antes de calcular:** todas las calculadoras muestran `ProyectoActivoBar` con el
  nombre del proyecto y un selector de piso. Ya no hay que llegar al resultado para saber
  dónde se guardará la partida.
- **Visores sin datos de ejemplo:** Cimientos, Muros, Vigas, Losa, Escalera, Acabados,
  Columnas y Zapata muestran `ViewerEspera` hasta que el usuario ingresa sus medidas. Se
  eliminó la esbeltez falsa que Muros mostraba con los campos vacíos.
- **Ejemplos bloqueados en edificios:** dentro de un proyecto 3–5, `Resultado` no permite
  guardar un cálculo marcado como EJEMPLO; el botón queda deshabilitado y explica que se
  necesitan las medidas del plano.

## Verificación de la última sesión

Ejecutado y aprobado:

```bash
npm test        # 80/80
npx oxlint src  # 0
npm run build   # OK
```

- Build correcto: JS inicial `418.98 kB` (118.14 kB gzip), CSS `25.34 kB`.
- Three.js queda en un chunk diferido de `571.27 kB` (142.40 kB gzip); la
  advertencia de chunk >500 kB ahora aplica solo a ese chunk bajo demanda.
- No se volvieron a correr las pruebas Playwright de sesiones anteriores.
- Persistencia: `localStorage`, clave `metra-peru-v1` (migra desde `obra-exacta-v1`).
- Checkpoint anterior: `6f34b6f`. Los cambios de esta sesión (P1 de metrado,
  respaldo JSON, organización por piso y visores diferidos) quedaron en los
  commits de checkpoint del 02/11/2026.

## Prioridad al retomar

1. **Validar con ingeniero colegiado:** rangos de columnas y zapatas, carga asumida de
   `1.0 t/m²` y mínimo de 5 t, fórmula de As,mín de vigas y recubrimientos. Ajustar textos
   y marcar claramente lo que es orientativo.
2. **Respaldo:** implementado el JSON completo. Falta probarlo en un teléfono real y
   decidir si hace falta un modo “combinar” además del reemplazo actual.
3. **Edición por piso:** ya se puede mover/copiar desde Mi Obra; falta evaluar un
   acceso directo desde cada partida y si conviene evitar duplicados al copiar
   varias veces.
4. **Lenguaje y accesibilidad:** pasar términos técnicos a lenguaje claro en la UI, mover
   códigos de norma a ficha técnica/PDF y asociar `label`/`input` con `htmlFor`/`id`.
5. **Rendimiento y offline:** carga diferida de Three.js ya implementada; falta
   evaluar PWA/offline y completar pruebas unitarias del motor dentro del proyecto.
6. **Cierre documental:** actualizar el MD de especificación después de la validación técnica
   y de flujo.
7. **Git:** checkpoint del 02/11/2026 hecho; revisar el diff de los 5 arreglos de
   metrado antes de la próxima sesión.

## Reglas de producto vigentes

- 1–2 pisos: "Sugiéreme" es orientativo.
- 3–5 pisos: sección Edificio con dos puertas: "Tengo planos" o "No tengo planos todavía".
- Más de 5 pisos: fuera de alcance del producto.
- No usar "Sugiéreme" para 3–5 pisos.
- La sugerencia es una **medida usual**, nunca un "diseño seguro".
- Fuera de rango: derivar a ingeniero.
- El metrado es el núcleo; costo y lista de compras son secundarios.
- Normas en lenguaje claro en la UI; códigos solo en ficha técnica/PDF.
- Orden fijo: cimientos → zapata → muros → columnas → vigas → losa → escalera → acabados.

## Pruebas temporales

Las pruebas Playwright están fuera del proyecto:

- `C:\Users\PREDATOR\AppData\Local\Temp\opencode\obra-exacta-p0.spec.ts`
- `C:\Users\PREDATOR\AppData\Local\Temp\opencode\obra-exacta-sugerir-edificio.spec.ts`
- `C:\Users\PREDATOR\AppData\Local\Temp\opencode\obra-exacta-p1-columna.spec.ts`
- `C:\Users\PREDATOR\AppData\Local\Temp\opencode\obra-exacta-p1.spec.ts` (columna + losa)
- `C:\Users\PREDATOR\AppData\Local\Temp\opencode\obra-exacta-floors-full.spec.ts`
- `C:\Users\PREDATOR\AppData\Local\Temp\opencode\obra-exacta-floors.spec.ts`

Ojo con el encoding: no reescribir estos `.spec.ts` con `Get-Content | Set-Content` en
PowerShell 5.1 (rompe los acentos). Usar la herramienta de escritura del agente.

Vite preview escucha en `localhost` (IPv6); usar `http://localhost:4173/`, no `127.0.0.1`.

La suite completa necesita timeout de 60 s. En Vite usar `domcontentloaded` y esperas
explícitas; `networkidle` no es confiable por el HMR. Las capturas pueden salir durante
la animación `fadeUp` de 0.18 s; esperar ~350 ms antes de fotografiar.

## Notas técnicas

- `src/index.css` está en Latin-1/Windows-1252 y usa CR. Evitar editarlo; preferir estilos inline.
- El scroll real está en `window`, no en `<main>`.
- Los campos nuevos del store son opcionales para no romper datos antiguos.
- Las etapas antiguas sin proyecto se tratan como "Casa".
- `AvisoEdificio` centraliza el aviso específico de 3–5 pisos.
- `ProyectoActivoBar` muestra el proyecto/piso antes de calcular y permite cambiar de piso.
- `ViewerEspera` es el estado vacío común de todos los visores: no dibuja geometría ni
  advertencias hasta que existan medidas.

## Para levantar mañana

```bash
npm run dev
```

Continuar por la validación con ingeniero o por el respaldo JSON.


## Publicaci?n y SEO (03/11/2026)

- Se prepar? la salida a producci?n: OG PNG 1200?630, iconos PWA 192/512 y apple-touch, manifest completo.
- Service worker (`public/sw.js`) + registro en `src/main.tsx`: la app queda disponible offline despu?s de la primera visita. Probado con Playwright en iPhone 13, incluyendo recarga sin conexi?n.
- Contenido indexable visible en Inicio: gu?a de materiales, c?mo funciona y 5 preguntas frecuentes; JSON-LD actualizado (WebSite, Organization, WebApplication, FAQPage).
- Metadatos: t?tulo/description cortos, canonical, hreflang, preconnect de fuentes y hoja de Google Fonts movida fuera del CSS.
- Verificaci?n: 78/78 tests, oxlint 0, build OK. JS inicial 415.10 kB (117.01 kB gzip); Three.js diferido 571.27 kB.
- Pendiente: validaci?n con ingeniero, Search Console, probar la vista previa social real y definir el dominio definitivo.
- Checklist de publicaci?n: `PRODUCCION.md`.
