# Plan — Predimensionado estructural de la casa (v2)

> Documento de arquitectura de producto y técnica. No es código todavía.
> Objetivo: pasar de "calculadoras por elemento con una sugerencia" a
> "predimensionado de la estructura completa, visto en 3D y metrado desde el
> mismo modelo".

---

## 0. Resumen ejecutivo

El predimensionado actual funciona, pero está planteado como **calculadora de
partes**: cada página pregunta luz, pisos y sistema, y sugiere una medida
aislada. Eso sirve para responder "¿cuánto mide una columna?", no para
predimensionar una casa.

La unidad correcta de predimensionado es el **sistema estructural**, porque las
partes se cargan entre sí:

```
losa → viguetas → vigas → columnas / muros → cimiento → suelo
```

Una viga no se puede dimensionar sin saber qué losa carga y cuánto; una columna
no se puede dimensionar sin el área tributaria de vigas; una zapata no se puede
dimensionar sin la carga de la columna y la presión admisible del suelo.

**Propuesta:** un `ModeloEstructural` paramétrico (planta + niveles + ejes +
elementos + cargas), un motor que lo predimensiona en orden topológico, una
vista 3D/2D del esquema y un metrado derivado del mismo modelo. Las
calculadoras actuales se conservan, pero pasan a ser la **vista de detalle** de
un elemento del modelo, no la puerta de entrada.

El 3D es la interfaz natural para entender la estructura, pero **el 3D no es la
fuente de verdad**: la fuente de verdad es el modelo; el 3D y el metrado son dos
vistas de él.

---

## 0.1 Alcance vigente (actualizado 18/12/2026)

El producto tiene **dos modos explícitos** y una biblioteca común de calculadoras:

| Modo | Qué hace | Límite |
|---|---|---|
| **Casa 1–2 pisos** (Modelo de mi casa) | Predimensionado orientativo de losa, vigas, columnas, muros, cimentación y escalera + plano 2D, 3D, metrado y PDF | 1–2 pisos, planta rectangular, ejes regulares; pórticos y casos fuera de envolvente derivan a ingeniero |
| **Edificio 3–5 pisos** (Edificio) | **Solo metrado por piso con planos** aprobados por un ingeniero; organiza partidas, precios y avance | 3–5 pisos; **no** sugiere secciones, acero, densidad ni zapatas |

La frontera de 1–2 pisos es una **decisión de seguridad y responsabilidad
normativa**, no una funcionalidad faltante: desde 3 pisos el diseño exige
análisis estructural (E.030/E.060/E.070) firmado por un ingeniero colegiado. Por
eso no se extiende `DatosCasa.pisos` a 3–5 ni se inventan reglas automáticas
para edificios. En modo Edificio, todas las calculadoras ocultan o desactivan
“Sugiéreme la medida” y trabajan solo con medidas del plano.

---

## 1. Diagnóstico: por qué el flujo por partes pierde el hilo

### 1.1 El camino de cargas

| Elemento | Qué recibe | De quién depende |
|---|---|---|
| Losa aligerada | peso propio, acabados, sobrecarga, tabiques | geometría del paño y dirección de viguetas |
| Viga | losa (solo si es perpendicular a las viguetas), muro, peso propio | luz, continuidad, ancho tributario |
| Columna / muro | reacción de vigas y losa | área tributaria y posición (esquina/borde/centro) |
| Cimiento / zapata | carga de columna o muro | carga total y `q_adm` del suelo |
| Escalera | su geometría y cargas | altura entre pisos y ubicación |

### 1.2 Ejemplos donde el flujo por partes se contradice

1. **Dirección de la losa.** En una losa aligerada unidireccional, las vigas
   paralelas a las viguetas casi no reciben losa; las perpendiculares reciben
   una franja tributaria. Si el usuario metra todas las vigas con la misma
   sección y la misma carga, sobreestima unas y subestima otras.
2. **Área tributaria de columnas.** Una columna de esquina recibe ~1/4 del paño;
   una interior, el paño completo. La calculadora de columnas no pregunta la
   posición; la de zapata sí. El modelo la asigna sola.
3. **Albañilería confinada vs pórticos.** En confinada, el sistema lateral son
   los muros y las "columnas" son de confinamiento (mínimos E.070); en pórticos,
   la columna se dimensiona por carga axial y deriva. Son dos lógicas distintas
   que no se pueden mezclar en una misma sugerencia.
4. **Cierre de cargas.** Si cambia el espesor de losa, cambia el peso propio,
   cambian las cargas a vigas, columnas y cimiento. Una calculadora aislada no
   puede propagar ese cambio; el modelo sí.

### 1.3 Lo que una calculadora por elemento no puede hacer

- Verificar **densidad de muros** (E.070) ni **regularidad** (E.030).
- Detectar una **viga que no tiene apoyo** o una columna que no recibe viga.
- Evitar **incompatibilidades** (columna 13×25 con viga 13×35, o zapata más
  chica que la columna).
- Producir un **metrado coherente** por niveles y por elemento.

---

## 2. Principio rector

**Un modelo, tres vistas, un metrado.**

1. **Modelo** (`ModeloEstructural`): la verdad geométrica y de cargas.
2. **Vista 3D**: entender la estructura; clic en un elemento → su ficha.
3. **Vista 2D**: plano de ejes y secciones para imprimir/PDF.
4. **Metrado**: se calcula desde el modelo, no desde los meshes de Three.js.

El usuario no vuelve a escribir "luz = 4" en otra página: ese dato vive en el
modelo y todas las vistas lo leen.

---

## 3. Base normativa y matriz de reglas

### 3.1 Normas y manuales a usar

| Tema | Fuente | Uso en la app |
|---|---|---|
| Cargas | RNE **E.020** | cargas vivas y muertas por uso |
| Sismo | RNE **E.030** | elección de sistema, regularidad, límites cualitativos |
| Suelos | RNE **E.050** | `q_adm` y profundidad de cimentación |
| Concreto armado | RNE **E.060** | mínimos de vigas/columnas, deflexión, recubrimientos |
| Albañilería | RNE **E.070** | espesor, esbeltez H/t ≤ 20, densidad de muros, confinamiento |
| Arquitectura | RNE **A.010 / A.020** | escaleras (huella 25–28, contrahuella ≤ 18, ancho ≥ 0.90) |
| Dosificación y rendimientos | Manuales Capeco ya usados en `tablas.json` | metrado |

> **Regla de oro:** ninguna constante estructural se escribe "de memoria" en el
> código. Va en un archivo de reglas con `fuente`, `norma`, `artículo` y
> `version`, revisable por un ingeniero sin leer TypeScript.

### 3.2 Reglas iniciales (a validar con ingeniero)

| Elemento | Regla propuesta | Base | Se niega si |
|---|---|---|---|
| Losa aligerada | h = L/25 continuo, L/20 simple; mínimo 17 cm; tabla actual como respaldo | E.060 (deflexión) | L > 7.5 m, paño irregular |
| Viga | h ≥ L/16–L/21 según continuidad; mínimo 20 cm; b = 13 confinada / ≥ 25 pórticos | E.060, E.070 | L > 5 m, voladizo > 1.5 m |
| Columna confinada | 13×20 / 13×25 / 13×30; 4–6 barras; estribos Ø 1/4 | E.070 | H/t > 20, pórticos |
| Columna pórticos | Ag ≥ Pu / (0.25 f'c); mínimo 25×25 | E.060 (predimensionado) | 3+ pisos, suelo blando, deriva |
| Muro | soga 13 cm, KK18, H/t ≤ 20, densidad de muros | E.070 | H/t > 20, pandereta portante |
| Cimiento corrido | B = w / q_adm, 0.50–0.90 m; zanja ≥ 0.80 m | E.050 | suelo blando, pórticos |
| Zapata aislada | B = P / q_adm; espesor 40–60 cm | E.050 | 3+ pisos, `q_adm` desconocida |
| Escalera | Blondel 60–64; huella 25–28; contrahuella ≤ 18 | A.010/A.020 | H > 3.5 m en un tramo |

### 3.3 Producto de esta fase

- `src/engine/reglas/reglas-estructurales.json`: constantes, umbrales y
  fórmulas con metadatos de fuente.
- `REGLAS.md`: la misma matriz en lenguaje de obra, para que un ingeniero la
  firme o la corrija.
- Un test que falla si una regla no tiene `fuente`.

---

## 4. Modelo de datos

```ts
export interface ModeloEstructural {
  id: string;
  schema: 2;
  nombre: string;
  contexto: ContextoEstructural;
  planta: PlantaEstructural;
  niveles: NivelEstructural[];
  elementos: ElementosEstructurales;
  cargas: CargasModelo;
  resultado: ResultadoPredimension;
  estado: 'borrador' | 'predimensionado' | 'metrado';
}

export interface ContextoEstructural {
  uso: 'vivienda';
  pisos: 1 | 2;                       // 3–5 → brief para ingeniero
  sistema: 'confinada' | 'porticos';
  zonaSismica: 1 | 2 | 3 | 4;
  suelo: { tipo: 'blando' | 'intermedio' | 'duro' | 'manual'; qAdm: number; prof: number };
  fc: 210 | 175 | 245 | 280;
  fy: 4200;
  alturaPiso: number;
  escalera: boolean;
  tanque: boolean;
}

export interface PlantaEstructural {
  largo: number;
  ancho: number;
  ejesX: number[];                    // posiciones en metros
  ejesY: number[];
  panos: PanoEstructural[];
  escalera?: { panoId: string; ancho: number };
}

export interface PanoEstructural {
  id: string;
  x0: number; x1: number;
  y0: number; y1: number;
  losa: { direccion: 'x' | 'y'; espesor: number };
}

export interface ElementosEstructurales {
  columnas: ColumnaModelo[];
  vigas: VigaModelo[];
  muros: MuroModelo[];
  cimientos: CimientoModelo[];
  escalera?: EscaleraModelo;
}
```

**MVP:** una sola planta repetida en todos los niveles (casa rectangular con
ejes regulares). **Fase posterior:** plantas distintas por nivel, voladizos,
patios y plantas en L.

---

## 5. Motor de predimensionado

### 5.1 Geometría

1. Normalizar ejes y paños.
2. Asignar dirección de viguetas al lado corto de cada paño.
3. Crear columnas en intersecciones (o puntos de confinamiento si es
   albañilería), vigas por eje y muros por borde/ejes portantes.
4. Calcular áreas y anchos tributarios:
   - viga perpendicular a viguetas: `bTrib = (pañoIzq + pañoDer) / 2`
   - viga paralela: `bTrib = 0` (solo peso propio y muro)
   - columna: `(Lx/2 + Lx/2) × (Ly/2 + Ly/2)` según posición
   - muro: `(Lx/2 + Lx/2)` si es portante

### 5.2 Cargas (E.020)

Separar en vez del actual "1.0 t/m² por piso":

| Carga | Valor referencial |
|---|---|
| Peso propio losa aligerada | E.020 Anexo 1: 17 cm → 280 · 20 cm → 300 · 22 cm → 320 · 25 cm → 350 · 30 cm → 420 kg/m² (incluye bloques) |
| Acabados + cielo raso | ~100 kg/m² |
| Tabiques | ~100 kg/m² |
| Viva vivienda | 200 kg/m² |
| Viva escalera/corredor (vivienda) | 200 kg/m² |
| Viva azotea | 100 kg/m² |

Combinación de gravedad para predimensionar: `1.4 D + 1.7 L`.
La carga de sismo se usa solo para **elegir el sistema y advertir**, no para un
análisis dinámico completo.

### 5.3 Orden de cálculo y cierre

```
1. Losa  → espesor y peso
2. Vigas → sección con la carga de losa + muro + peso propio
3. Columnas / muros → reacción de vigas + peso propio
4. Cimentación → carga acumulada / q_adm
5. Escalera → geometría y carga
6. Chequeos de sistema
```

Como al cambiar una sección cambia el peso propio, se repite el lazo **2–3
veces** hasta que las dimensiones se estabilicen (tolerancia 1 cm). Se registra
la iteración en la ficha.

### 5.4 Chequeos de sistema

- Densidad de muros en cada dirección (E.070 Art. 19.2b: `ΣL·t/Ap ≥ Z·U·S·N/56`).
- Esbeltez H/t de muros.
- Relación viga-columna y luces máximas.
- Continuidad de la cadena de apoyo (ningún elemento "flotando").
- Regularidad en planta (MVP: solo rectangular; L/T se deriva a ingeniero).
- Consistencia de cargas: suma de reacciones = peso total (test de balance).

### 5.5 Envolvente y derivación

Si el modelo sale de la envolvente (3+ pisos, pórticos con luces grandes, suelo
blando, planta irregular, voladizos), no se inventa una medida: se genera un
**brief para el ingeniero** con geometría, cargas, supuestos y checklist. Es la
misma lógica de `requiereIngeniero` actual, pero a nivel de sistema.

---

## 6. UX/UI propuesta

### 6.1 Nueva puerta de entrada

En Inicio, dos caminos claros:

- **"Predimensiona mi casa"** (nuevo, primario): 4 datos → esquema completo.
- **"Ya tengo medidas / metrar por partida"** (secundario): calculadoras
  actuales, sin cambios.

### 6.2 Flujo de 3 pasos

1. **La casa:** pisos, sistema, largo × ancho, número de paños (o luz típica),
   altura de piso, escalera sí/no, tanque sí/no.
2. **El suelo:** tipo o `q_adm`, profundidad, zona sísmica (departamento).
3. **El esquema:** 3D + tabla de medidas + avisos.
4. **Metrado:** partidas agrupadas por nivel y elemento → "Agregar a Mi obra".

Barra fija con los supuestos ("2 pisos · confinada · luz 4.0 m · suelo
intermedio") visible en todas las pantallas.

### 6.3 El tablero que evita perder el hilo

Una tabla única:

| Elemento | Medida | Regla | Estado | Acciones |
|---|---|---|---|---|
| Losa paño A | 20 cm, viguetas en X | L/25 | OK | editar · ver ficha |
| Viga eje 2 | 13×30 | L/16 | OK | editar · ver ficha |
| Columna B-2 | 13×30 | E.070 | OK | editar · ver ficha |
| Cimiento eje A | 0.50 m | q_adm | OK | editar · ver ficha |

Editar una fila recalcula los dependientes y muestra **"qué cambió"**. Esa es
la diferencia con el flujo por partes.

### 6.4 "¿Qué cambia si…?"

Panel comparativo con presets generados desde los datos actuales: un piso más
(si hay 1), cambiar a pórticos, suelo más blando, un paño menos en X y planta
20 % más larga. Cada escenario reconstruye el mismo `ModeloEstructural` y
compara losa, viga, columna, cimiento, carga total, densidad de muros y
`requiereIngeniero` contra la casa actual. Si el escenario sale de la
envolvente, muestra el motivo y ofrece copiar su brief para el ingeniero.
Sirve para negociar con el maestro/ingeniero sin rehacer el metrado.

### 6.5 Relación con las calculadoras actuales

- Cada fila del tablero tiene "Ver detalle y metrar": abre la calculadora
  existente **precargada con los valores del modelo**.
- Si el usuario edita allí una medida, vuelve al modelo como override y se
  re-chequea el sistema.
- Las calculadoras no se tiran: se convierten en el modo experto.

### 6.6 Móvil

- 2D por defecto (plano de ejes + secciones), 3D bajo demanda.
- Tabla en acordeón por nivel.
- Los inputs del paso 1 en una sola pantalla.

---

## 7. Del modelo al metrado

1. Por cada elemento del modelo, llamar a la función de `calc.ts` que ya existe
   (`calcLosa`, `calcVigas`, `calcColumnas`, `calcMuros`, `calcCimientos`,
   `calcEscalera`, `calcZapata`).
2. Agrupar por familia (losas, vigas, columnas, muros, cimentación, escalera);
   los elementos de la planta se calculan una vez y se escalan por
   `niveles.length`. Cimentación y escalera se miden una sola vez. Una viga
   compartida entre dos paños se metra una vez.
3. Reutilizar `EtapaGuardada` con ids `modelo-*` para que "Mi obra", el PDF y el
   respaldo sigan funcionando. Al actualizar, se retiran las partidas `modelo-*`
   anteriores y se agregan las nuevas en bloque; las partidas manuales no se
   tocan.
4. La zapata se mide con el lado que adoptó el modelo (`cimiento.ancho`), no con
   un lado recalculado más pequeño.
5. El PDF incluye: tabla de partidas consolidadas, supuestos, reglas usadas y
   sello "ORIENTATIVO — requiere revisión de ingeniero". Sale sin precios; el
   presupuesto se arma en Mi obra con los precios del usuario.

---

## 8. Arquitectura técnica

```
src/engine/modelo/
  tipos.ts            ModeloEstructural y elementos
  geometria.ts        ejes, paños, tributarias, creación de elementos
  cargas.ts           D + L, combinaciones, propagación
  predimensionar.ts   losa → viga → columna/muro → cimiento
  verificar.ts        densidad de muros, esbeltez, regularidad, cadena
  metrar.ts           modelo → partidas de calc.ts (F3)
  metrar.test.ts      partidas, supuestos y no duplicación
  precarga.ts         elemento → payload exacto para su calculadora (F4)
  escenarios.ts       presets "¿qué cambia si…?" y comparación (F4)
  precarga.test.ts    valores exactos por tipo de elemento
  escenarios.test.ts  presets, reconstrucción y derivación a ingeniero

src/engine/reglas/
  reglas-estructurales.json
  reglas.ts           lector tipado + validación de fuente

src/components/
  ModeloTablero.tsx        tablero editable de DatosCasa
  PlanoEstructural2D.tsx   SVG 2D con ejes, paños, vigas, columnas, muros, cimiento
  ModeloIsometrico3D.tsx   SVG isométrico liviano, sin Three.js; clicable (F4)
  ModeloResumen.tsx        medidas, cargas, chequeos y texto para ingeniero
  ModeloMetrado.tsx        partidas, supuestos y acciones del metrado
  ModeloFicha.tsx          ficha del elemento seleccionado en 2D o 3D
  fichaModelo.ts           selección → ficha, calculadora, luz y precarga exacta
  ModeloWhatIf.tsx         panel "¿qué cambia si…?" y brief del escenario
  PrecargaAviso.tsx        aviso de datos traídos desde el modelo
  modeloVista.ts           borrador ↔ DatosCasa, resumen y texto

src/pages/
  ModeloCasa.tsx           página F2/F3/F4; tablero, vistas, ficha, what-if y metrado
  ModeloWizard.tsx         entrada guiada en cuatro pasos (F4)
  EditorMuros.tsx          apagar tramos, declarar vanos y croquis (F0.5)
```

Store: `casa: DatosCasa`, `setCasa`, `limpiarCasa`. El `ModeloEstructural` se
deriva en la página con `crearModelo` + `predimensionarModelo`; no se persiste
para evitar dos fuentes de verdad. El respaldo incluye `casa` de forma opcional
(los respaldos anteriores siguen siendo válidos).

---

## 9. Plan por fases

| Fase | Entregable | Estimación | Criterio de aceptación | Estado |
|---|---|---|---|---|
| **F0** | Reglas con fuente + tipos + geometría + cargas (motor puro, sin UI) | 2 días | 3 casas "golden" generan ejes, paños y tributarias correctas | ✅ 09/12/2026 |
| **F1** | Predimensionado losa→viga→columna/muro→cimiento + chequeos + fichas | 3 días | invariante "sin `bad`" y balance de cargas al 1% | ✅ 09/12/2026 |
| **F2** | 3D esquemático + plano 2D + tablero editable | 3 días | clic en elemento → ficha; editar → recalcula dependientes | ✅ 11/12/2026 (ficha 2D en F4) |
| **F3** | Metrado desde el modelo + Mi obra + PDF con supuestos | 2 días | suma de partidas = metrado del modelo; sin duplicados | ✅ 11/12/2026 |
| **F4** | Wizard, clic en 3D, precarga exacta, "¿qué cambia si…?", móvil, respaldo v2 | 2 días | flujo completo en 375 px y 1440 px | ✅ 14/12/2026 |
| **F0.5** | Endurecimiento normativo y confianza: solera/viga flexural, reacciones por continuidad, escalera incremental en balance, azotea accesible 200 kg/m², perfil manual S3, densidad con vanos netos, muros omitidos, respaldo validado, UX de estados obsoletos/borrador | 1 día | 192 tests, tsc/oxlint/build verdes | ✅ 18/12/2026 |

**Estado Fase 1 de producto (18/12/2026):** `src/store/modoEdificio.ts` centraliza
el modo derivado de `proyectoActivo !== null` (`useModoEdificio`). Las siete
calculadoras ocultan o deshabilitan “Sugiéreme la medida” en modo Edificio, con
guardas en handlers, aviso `AvisoSoloMetrado` (“solo metrado con planos”) y salida
“Salir a modo casa” en `ProyectoActivoBar`; `PredimensionCard` tiene guarda
central. La portada muestra dos caminos explícitos y `Edificio` aclara que no
predimensiona. Pruebas nuevas de selector y render SSR de calculadoras/portada;
total 201 tests.

**Estado F2:** página `ModeloCasa` con tablero, plano 2D y volumen 3D SVG,
resumen de medidas/chequeos, copia para ingeniero y botón para llevar la luz y
el contexto a las calculadoras. El 3D es una vista del mismo `ModeloEstructural`;
no se usó Three.js para mantenerlo determinista, liviano y testeable.

**Estado F3:** `metrarModelo` agrupa las partidas por familia (losas, vigas,
columnas, muros, cimentación, escalera), escala solo los elementos que se
repiten por nivel y deja cimentación/escalera una sola vez. `ModeloMetrado`
muestra el detalle y los supuestos; “Agregar/actualizar metrado” reemplaza las
partidas `modelo-*` en Mi obra sin duplicar las manuales. Si el modelo requiere
ingeniero, el botón primario es copiar los datos, no comprar. El PDF sale con
supuestos y sin precios; el presupuesto se arma en Mi obra con los precios del
usuario.

**Estado F0.5 (18/12/2026):** el motor endureció las reglas de viga (solera sobre
muro por E.070 Art. 20.4 y tramo abierto por L/12), reacciones de vigas continuas
por número de tramos, incremento de escalera sumado al primer paño con balance
propio, sobrecarga de azotea accesible (200 kg/m²), perfil de suelo manual S3
conservador y densidad de muros con longitud neta de vanos. El tablero permite
apagar tramos y declarar vanos; `geometria.ts` parte los muros en segmentos
sólidos. La UI bloquea metrado/PDF cuando el borrador queda inválido, conserva el
último modelo válido con aviso visible, preserva el borrador al saltar del wizard
y pide confirmación en acciones destructivas. Reglas en `2026.12-f0.5`.

**Estado F4:** cerrado el pendiente de F4. El plano 2D y el volumen 3D
seleccionan losa, viga, columna, muro, cimiento o escalera y abren la misma
`ModeloFicha` con medidas, regla y acceso a la calculadora experta. La ficha
incluye `precarga` exacta del elemento (geometría, cargas, acero disponible y
contexto), que `App` mantiene en memoria y pasa a la calculadora
correspondiente; columna y zapata abren en modo “medida”, todas muestran
`PrecargaAviso`, y la flecha ← devuelve al modelo sin guardar la precarga en
`localStorage`. `ModeloWhatIf` compara la casa actual con presets (piso extra,
pórticos, suelo más blando, paño menos en X, planta 20 % más larga) usando el
mismo motor y, si el escenario requiere ingeniero, muestra el motivo y copia su
brief. `ModeloWizard` ofrece la entrada guiada en cuatro pasos y escribe `casa`
antes de abrir el tablero; el deep-link `#casa` sigue entrando directo.
Respaldos v2 y móvil quedaron cubiertos en entregas previas.

**MVP recomendado (≈1 semana):** F0 + F1 + F2 + F3 con plano 2D, 3D básico,
metrado orientativo y entrada guiada. Permite validar la idea con un ingeniero y
con usuarios antes de invertir en la edición exacta por elemento.

**Fuera de alcance por ahora:** plantas en L/T, voladizos, sótanos, muros de
contención, losa en dos direcciones, **predimensionado automático de edificios
de 3–5 pisos** (esos solo se metran por piso con planos), importación de
planos/CAD/BIM.

---

## 10. Pruebas y control de calidad

- **Reglas:** una prueba por regla con casos límite (luz 4.0/4.01, H/t 20).
- **Balance:** la suma de cargas que llegan a cimentación = peso total del
  modelo (tolerancia 1%).
- **Invariante:** si `requiereIngeniero === false`, correr el metrado no produce
  avisos `bad`.
- **Geometría:** número de columnas/vigas esperado para una planta 10×8 con 2×1
  paños.
- **3D:** el SVG isométrico se renderiza sin coordenadas `NaN` y usa los
  mismos elementos del modelo (losas, vigas, columnas, muros, cimiento,
  escalera).
- **Metrado:** cada partida tiene id de familia único; `metrarModelo` no produce
  `NaN`, usa solo materiales del catálogo y escala los elementos repetidos por
  nivel. Las partidas del modelo se reemplazan en bloque en Mi obra.
- **Ficha y wizard:** la ficha de cada tipo se arma sin `NaN`, abre la
  calculadora correcta (cimiento corrido vs zapata) y el wizard renderiza sus
  tres pasos y valida antes de escribir `casa`.
- **Regresión:** los 201 tests actuales siguen pasando; las calculadoras
  actuales no cambian de comportamiento en modo casa y en modo Edificio solo
  metran medidas del plano sin “Sugiéreme”.

---

## 11. Riesgos y decisiones abiertas

| Riesgo | Mitigación |
|---|---|
| El 3D parece un diseño definitivo | sello "ORIENTATIVO", memoria de supuestos, revisión de ingeniero obligatoria para obra |
| Complejidad tipo CAD/BIM | MVP rectangular y paramétrico; nada de IFC ni geometría libre |
| Reglas mal calibradas | JSON con fuente + revisión de ingeniero colegiado antes de publicar |
| Rendimiento del 3D | F2 usa SVG isométrico determinista; 2D por defecto. Three.js queda para una vista interactiva posterior |
| Migración de datos | schema 2 + migración del `contexto` actual |
| Metrado duplicado | partidas del modelo con prefijo `modelo-`; al actualizar se retiran y reemplazan en bloque, sin tocar las manuales |

Decisiones que conviene cerrar antes de F0:

1. ¿La casa es solo rectangular en el MVP? (recomendado: sí)
2. ¿Se permite editar la planta arrastrando ejes o solo con inputs numéricos?
   (recomendado: inputs numéricos primero)
3. ¿El metrado automático entra en el MVP o en F3? (cerrado: F3, ya implementado)
4. ¿Validación con ingeniero antes de publicar? (recomendado: sí, bloqueante)

---

## 12. Recomendación de arranque

1. **Escribir `REGLAS.md` y la matriz de reglas con fuente** (medio día). Es el
   activo más valioso y lo que permite que un ingeniero corrija sin tocar
   código.
2. **F0 + F1 con tests**, sin UI: que el motor produzca un esquema coherente y
   con balance de cargas.
3. **F2 con un 3D esquemático y un plano 2D**, para validar la UX con un
   ingeniero y 2–3 usuarios.
4. Recién después, metrado automático y wizard.

El 3D es la cara visible, pero el valor real está en el modelo y en las reglas
trazables. Si se empieza por el 3D, se corre el riesgo de tener una maqueta
bonita que no resiste una revisión técnica.
