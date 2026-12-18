# Reglas del predimensionado estructural

> **Estado: borrador (`2026.12-f0.5`).** Ninguna regla está validada todavía por un
> ingeniero colegiado. La app debe mostrar el sello **ORIENTATIVO** y derivar a
> un ingeniero cuando el modelo salga de la envolvente.
>
> Este documento es la versión para revisar con un ingeniero. La fuente de
> verdad para el código es `src/engine/reglas/reglas-estructurales.json`.

---

## 0. Cómo se usa

- Cada constante del motor tiene `valor`, `unidad`, `fuente`, `norma` y
  `estado` (`por-validar` o `validado`).
- El test `src/engine/reglas/reglas.test.ts` falla si una regla no declara
  fuente o norma.
- Para cambiar una regla: editar el JSON, correr `npm test` y actualizar este
  documento. No se cambian números "a mano" en el código.
- Un ingeniero puede revisar este documento y marcar cada fila como
  `validado` o corregir el valor. El código no necesita cambios.

---

## 1. Envolvente del producto

| Regla | Valor | Fuente | Estado |
|---|---|---|---|
| Pisos máximos | 2 | Decisión de producto | por validar |
| Altura entre pisos | 2.20 – 4.00 m | RNE A.010 / producto | por validar |
| Paños máximos por dirección | 12 | Decisión de producto (MVP) | por validar |
| Relación largo/ancho | aviso > 3.0; deriva > 4.0 | RNE E.030 (regularidad) | por validar |
| Relación paño mayor/menor | aviso > 1.5; deriva > 2.5 | RNE E.030 (regularidad) | por validar |

**Alcance vigente del producto (decisión de seguridad, no funcionalidad faltante):**

- **Casa 1–2 pisos:** predimensionado orientativo automático con la envolvente de
  este documento (`pisosMaximos = 2`).
- **Edificio 3–5 pisos:** solo **metrado por piso con planos** aprobados por un
  ingeniero. La app no sugiere secciones, acero, densidades ni zapatas en este modo.
- **3+ pisos, plantas irregulares, voladizos, sótanos, losa en dos direcciones,
  muros de contención, terreno en ladera:** no reciben medidas automáticas.

Fuera de la envolvente de casa, la app no inventa una medida: genera un brief
para el ingeniero o limita el flujo a metrar las medidas de los planos.

**Comportamiento de UI vigente (Fase 1, 18/12/2026):** el modo Edificio se deriva
de `proyectoActivo !== null` mediante `useModoEdificio`. Con un proyecto activo,
las siete calculadoras ocultan o deshabilitan “Sugiéreme la medida” (incluida la
guarda central de `PredimensionCard`), muestran `AvisoSoloMetrado` y permiten
salir a modo casa desde `ProyectoActivoBar`; el motor y la versión de reglas
`2026.12-f0.5` no cambian.

---

## 2. Cargas (RNE E.020)

| Carga | Valor | Fuente | Estado |
|---|---|---|---|
| Peso propio del concreto armado | 2400 kg/m³ | Práctica de obra; E.020 | por validar |
| Peso propio de albañilería | 1800 kg/m³ | Práctica de obra; E.020 | por validar |
| Peso propio de losa aligerada | 17 cm → 280 · 20 cm → 300 · 22 cm → 320 · 25 cm → 350 · 30 cm → 420 kg/m² | **E.020, Anexo 1** (incluye viguetas y bloques) | por validar |
| Acabados de piso + cielo raso | 100 kg/m² | Estimación de obra | por validar |
| Tabiques livianos | 100 kg/m² | Estimación de obra | por validar |
| Tarrajeo + pintura de muro | 80 kg/m² | Estimación de obra | por validar |
| Viva en vivienda | 200 kg/m² | **E.020, Tabla 1** | por validar |
| Viva en escalera/corredor (vivienda) | 200 kg/m² | **E.020, Tabla 1** | por validar |
| Viva en azotea | 100 kg/m² | **E.020, Tabla 1** | por validar |
| Viva en azotea accesible o terraza | 200 kg/m² | **E.020, Tabla 1** | por validar |
| Combinación de gravedad | 1.4 D + 1.7 L | **E.060** | por validar |
| Mayoración de zapata | 1.10 | Práctica (peso propio + relleno) | por validar |

La app separa carga muerta y viva. No usa el antiguo "1.0 t/m² por piso": ese
valor era conservador, pero no permitía explicar el camino de cargas.

El peso propio de la losa aligerada sale de la tabla de E.020, no solo del
volumen de concreto. Calcularlo como `espesor × 0.7 × 2400` (o con el volumen
de concreto de `tablas.json`) subestima entre 90 y 150 kg/m² porque no cuenta
los bloques de aligeramiento. El volumen de concreto se sigue usando para el
metrado de materiales, no para la carga estructural.

---

## 3. Camino de cargas y orden de cálculo

```
losa → viguetas → vigas perpendiculares → columnas / muros → cimiento → suelo
```

Supuestos del MVP:

1. Losa aligerada **unidireccional**; las viguetas corren en el lado corto del
   paño.
2. Solo las vigas **perpendiculares** a las viguetas reciben carga de losa.
   Las paralelas reciben cero losa; solo su peso propio (y el tabique si es
   pórticos).
3. El ancho tributario de una viga es la suma de medio paño a cada lado.
4. El área tributaria de una columna se calcula con medias luces en X e Y:
   esquina ≈ 1/4 de paño, borde ≈ 1/2, centro ≈ 1 paño.
5. En albañilería confinada se asume muro en todos los ejes, salvo que el
   usuario apague tramos o declare vanos. El muro baja directo al cimiento
   corrido y no carga la solera.
6. En pórticos se asume tabique de fachada sobre las vigas perimetrales; las
   columnas reciben las reacciones de las vigas.
7. La escalera se predimensiona aparte, pero su **incremento** de carga (losa
   inclinada, escalones y viva hasta 200 kg/m²) se suma en el primer paño y se
   verifica contra el balance global; no se cuenta dos veces la losa base.
8. Los muros con vanos usan su longitud neta para densidad y peso; los vanos no
   se diseñan (dinteles y continuidad quedan para revisión de ingeniero).

---

## 4. Losa aligerada

| Regla | Valor | Fuente | Estado |
|---|---|---|---|
| Espesor por luz de vigueta | 17 cm ≤ 4.0 m · 22 cm ≤ 5.5 m · 25 cm ≤ 6.5 m · 30 cm ≤ 7.5 m | Práctica h ≈ L/25; E.060 | por validar |
| Espesor mínimo | 17 cm | Práctica; E.060 | por validar |
| Luz máxima de vigueta | 7.5 m | Práctica; E.060 | por validar |
| Separación de viguetas | ≤ 0.40 m | Práctica de obra | por validar |
| Aviso de deflexión | 22 cm para luz > 5.0 m (aviso, no bloqueo) | Criterio conservador; E.060 | por validar |

---

## 5. Vigas

| Regla | Valor | Fuente | Estado |
|---|---|---|---|
| Ancho en confinada | 13 cm (muro de soga) | **E.070** | por validar |
| Ancho en pórticos | ≥ 25 cm | **E.060** | por validar |
| Peralte mínimo constructivo en confinada | 20 cm | **E.070 Art. 20.4** | por validar |
| Peralte de solera sobre muro | h ≥ espesor de la losa adyacente y ≥ 20 cm; **no** se aplica L/12 ni L/16 | **E.070 Art. 20.4** | por validar |
| Peralte en tramo abierto de confinada | h ≥ L/12 | **E.060** | por validar |
| Peralte mínimo en pórticos | 40 cm | **E.060** | por validar |
| Deflexión en pórticos | h ≥ L/12 | **E.060** | por validar |
| Reacción apoyo exterior, 2 tramos | 0.375 de la carga | **E.060** (viga continua) | por validar |
| Reacción apoyo interior, 2 tramos | 0.625 de la carga | **E.060** (viga continua) | por validar |
| Reacción apoyo exterior, 3+ tramos | 0.42, criterio conservador | **E.060** (viga continua) | por validar |
| Reacción apoyo interior, 3+ tramos | 0.58, criterio conservador | **E.060** (viga continua) | por validar |
| Luz máxima en confinada | 5.0 m | Envolvente de producto | por validar |
| Luz máxima en pórticos | 6.0 m | Envolvente de producto | por validar |
| Peralte máximo | 60 cm | Práctica | por validar |
| Redondeo de peralte | 5 cm | Práctica comercial | por validar |

El peralte se unifica por línea de eje: si un tramo de la misma línea necesita
más peralte, toda la línea usa el mayor. Así no quedan vigas de 25 y 35 cm
alternadas en el mismo eje.

En albañilería confinada, la **solera sobre muro** no se predimensiona por
deflexión: gobierna el espesor de la losa que apoya sobre ella y el mínimo
constructivo de 20 cm (E.070 Art. 20.4). Solo los **tramos abiertos sin muro**
se tratan como viga flexural con h ≥ L/12 (E.060) y quedan marcados para
revisión de ingeniero. Las reacciones de vigas continuas se reparten por
tramos: 2 tramos usan 0.375/0.625; 3 o más usan 0.42/0.58 como envolvente
conservadora. Validar estos coeficientes con un ingeniero.

---

## 6. Columnas

### Albañilería confinada

| Caso | Sección | Refuerzo | Fuente |
|---|---|---|---|
| 1 piso, o 2 pisos con luz ≤ 4 m | 13 × 25 cm | 4 varillas (3/8" en 1 piso; 1/2" en 2 pisos) | E.070 |
| 2 pisos con luz 4–5 m | 13 × 30 cm | 6 varillas de 3/8" | Práctica; E.070 |
| Luz > 5 m | 13 × 30 cm referencial | Requiere ingeniero | Envolvente |

La columna de confinamiento no se dimensiona por carga axial: el muro es el
que recibe la carga vertical. Su sección la gobiernan los mínimos de E.070 y la
necesidad de confinar el muro.

### Pórticos

- `Ag ≥ Pu / (0.25 f'c)`, con `Pu = 1.4 D + 1.7 L`.
- Lado mínimo 25 cm; lado máximo 60 cm.
- Redondeo a 5 cm.
- **Siempre** requiere análisis estructural: la deriva y el sismo pueden
  gobernar antes que la carga axial.

---

## 7. Muros de albañilería

| Regla | Valor | Fuente | Estado |
|---|---|---|---|
| Espesor de soga | 0.13 m | **E.070** | por validar |
| Espesor mínimo | 0.13 m | **E.070** | por validar |
| Esbeltez H/e | ≤ 20 | **E.070** | por validar |
| Aviso de esbeltez | > 17 | Práctica; E.070 | por validar |
| Densidad mínima de muros | `ΣL·t / Ap ≥ Z·U·S·N / 56` | **E.070 Art. 19.2b + E.030** | por validar |
| Longitud mínima de muro | 1.20 m neta (descontando vanos) | E.070 / criterio de San Bartolomé | por validar |
| Aviso de densidad | 90 % – 100 % del mínimo | Criterio de producto; E.070 | por validar |
| Aviso de vano | ancho > 1.5 m o > 50 % del tramo | Criterio conservador; E.070 / E.060 | por validar |
| Altura asumida de vano para metrado | 2.1 m | Práctica de obra; criterio de metrado | por validar |

**Corrección de nombre:** E.070 no tiene una “Tabla 2 de densidades”. Su Tabla 2
es la de limitaciones de la unidad de albañilería. La densidad mínima está en la
**fórmula 19.2b**:

```
Σ L·t / Ap ≥ Z · U · S · N / 56
```

- `L` = longitud del muro incluyendo columnas; solo se cuentan muros con
  `L ≥ 1.20 m`.
- `t` = espesor efectivo (0.13 m en el modelo).
- `Ap` = área de la planta típica.
- `N` = número de pisos (1 o 2 en la envolvente de la app).
- `Z`, `U`, `S` = factores de E.030 2018.

| Zona | Z |
|---|---|
| 1 | 0.10 |
| 2 | 0.25 |
| 3 | 0.35 |
| 4 | 0.45 |

`U = 1.00` para vivienda común. El modelo no pregunta el perfil E.030, así que
lo deriva de la categoría del tablero:

| Suelo de la app | Perfil asumido | S en zona 4 / 3 / 2 / 1 |
|---|---|---|
| Duro / roca | S1 | 1.00 / 1.00 / 1.00 / 1.00 |
| Intermedio (arena o limo) | S2 | 1.05 / 1.15 / 1.20 / 1.60 |
| Blando / relleno | S3 | 1.10 / 1.20 / 1.40 / 2.00 |
| Manual (q_adm) | S3, conservador | 1.10 / 1.20 / 1.40 / 2.00 |

En presión manual sin perfil declarado se asume **S3 conservador** y se avisa
en el tablero; el estudio de suelos y el ingeniero deben confirmar el perfil real.

Cada tramo aporta su **longitud neta** (longitud total menos vanos declarados)
al peso y a la densidad. Solo los tramos con longitud neta ≥ 1.20 m cuentan
para la densidad; un vano ancho (> 1.5 m o > 50 % del tramo) genera aviso para
revisar dintel, continuidad y arriostre, pero el modelo no diseña el dintel.

Estados del chequeo:

- `ok`: ambas direcciones cumplen el mínimo.
- `warn`: ambas quedan entre el 90 % y el 100 % del mínimo.
- `bad`: alguna dirección queda por debajo del 90 %, o no hay muros útiles.
  Un `bad` hace `requiereIngeniero = true`.

Limitaciones: el modelo asume muros en todos los ejes salvo los tramos que el
usuario apague y usa el denominador **56** de la versión 2006 (la propuesta 2021
maneja 60; si se adopta, el mínimo baja). El descuento de vanos ya se aplica a
la densidad y al peso, pero el criterio de altura/ubicación de vanos es
referencial. Validar el mapeo suelo→perfil, el denominador y el descuento de
vanos con un ingeniero.

---

## 8. Cimentación

| Regla | Valor | Fuente | Estado |
|---|---|---|---|
| Profundidad mínima de zanja | 0.80 m | **E.050** / práctica | por validar |
| Ancho mínimo de cimiento corrido | 0.50 m | Práctica; E.050 | por validar |
| Ancho máximo de cimiento corrido | 0.90 m | Envolvente; E.050 | por validar |
| Lado mínimo de zapata aislada | 0.90 m | Práctica; E.050 | por validar |
| Lado máximo de zapata aislada | 2.50 m | Envolvente; E.050 | por validar |
| Espesor inicial de zapata | 0.40 m | Práctica; E.060 | por validar |
| Sobre cimiento | 0.15 m | Práctica | por validar |
| Presión admisible blando / intermedio / duro | 0.80 / 1.20 / 2.00 kg/cm² | Referencial; **E.050** | por validar |

Fórmulas:

- Cimiento corrido: `B = w / q_adm`, con `w` en t/m y `q_adm` en t/m²
  (`kg/cm² × 10`).
- Zapata aislada: `B = √(P × 1.10 / q_adm)`.
- La presión admisible real sale del estudio de mecánica de suelos. Los valores
  por tipo de suelo son solo para una estimación inicial.

---

## 9. Escalera

| Regla | Valor | Fuente | Estado |
|---|---|---|---|
| Huella mínima | 25 cm | **A.010 Art. 29 / A.020 Art. 15** | por validar |
| Huella recomendada | 27 cm | Práctica; A.020 | por validar |
| Contrahuella máxima | 18 cm | **A.010 / A.020** | por validar |
| Ancho libre | 0.90 – 1.20 m | **A.020** | por validar |
| Blondel (2H + h) | 60 – 64 cm | Práctica; A.020 | por validar |
| Espesor de losa (lanza) | 12 – 20 cm; típico 15 | Práctica; E.060 | por validar |
| Altura máxima de un tramo | 3.5 m | Práctica; A.020 | por validar |
| Incremento de carga al modelo | losa inclinada + escalones; viva hasta 200 kg/m² | **E.020, Tabla 1** | por validar |

Si el desarrollo de la escalera no cabe en el paño, la app avisa que se
necesitan dos tramos con descanso; no cambia la geometría sola.

---

## 10. Chequeos de sistema

| Chequeo | Qué hace | Estado |
|---|---|---|
| Losas | Luz de vigueta ≤ 7.5 m; espesor ≥ 17 cm | implementado |
| Vigas | Luz ≤ 5/6 m; solera ≥ losa adyacente y mínimo 20 cm; tramo abierto/pórticos h ≥ L/12; h ≤ 60 cm | implementado |
| Reacciones de vigas | 2 tramos 0.375/0.625; 3+ tramos 0.42/0.58 conservador | implementado |
| Columnas | Mínimos de E.070/E.060; en pórticos `Ag ≥ Pu/(0.25 f'c)` | implementado |
| Muros | H/e ≤ 20; espesor ≥ 0.13 m; vanos descontados del peso y la densidad | implementado |
| Cimientos | Ancho/lado dentro de rango; `q_adm` presente | implementado |
| Regularidad | Relación de planta y de paños | implementado |
| Densidad de muros | Fórmula 19.2b con longitud neta; `ok` / `warn` (90–100 %) / `bad` (<90 % o sin muros útiles) | implementado |
| Azotea transitable | Sobrecarga 200 kg/m² (E.020) y aviso de accesos/parapetos/impermeabilización | implementado |
| Balance de losa | La carga de cada paño debe cuadrar con la asignada a vigas (±1%) | implementado |
| Balance de escalera | El incremento de escalera cuadra con lo asignado a vigas del primer paño (±1%) | implementado |
| Escalera | Huella, contrahuella, Blondel, altura de tramo | implementado |

Cualquier chequeo en `bad` hace que `requiereIngeniero = true` y la app debe
mostrar los motivos.

---

## 11. Supuestos y limitaciones del MVP

1. Planta rectangular con ejes regulares (se aceptan ejes personalizados, pero
   no plantas en L/T).
2. Una misma planta repetida en todos los niveles.
3. El usuario puede apagar tramos de muro y declarar vanos; el modelo descuenta
   su longitud neta del peso y la densidad. La ubicación exacta del vano y el
   dintel no se diseñan.
4. La escalera se predimensiona aparte y su incremento de carga se suma al
   primer paño y al balance global; no se modelan dos tramos ni descansos.
5. No se calcula sismo, deriva, torsión ni punzonamiento. Solo se avisa.
6. No se importan planos CAD/BIM.
7. El metrado desde el modelo (F3) estima materiales con supuestos de armado y
   no incluye acabados, instalaciones ni movimiento de tierras adicional.

---

## 12. Pendientes de validación con ingeniero

Prioridad alta:

1. **Densidad mínima de muros**: validar el mapeo suelo→perfil E.030 (manual =
   S3 conservador), el denominador 56 (E.070 2006) vs. 60 (propuesta 2021) y el
   criterio de descuento de vanos por longitud neta. La fórmula 19.2b ya está
   implementada; no existe una “Tabla 2” de densidades.
2. **Cargas muertas**: confirmar acabados, tabiques, bloques de aligeramiento y
   peso de albañilería con un APU real; confirmar 200 kg/m² para azotea accesible.
3. **Cimentación**: confirmar anchos mínimos/máximos y la profundidad de 0.80 m
   para el contexto peruano.
4. **Pórticos**: definir hasta dónde puede llegar la app sin un análisis
   estructural (hoy: siempre deriva).
5. **Escalera**: confirmar el ancho mínimo, la regla de dos tramos y el
   incremento de carga adoptado.
6. **Vigas**: validar que las soleras sobre muro se rijan por E.070 Art. 20.4,
   que los tramos abiertos usen L/12 y los coeficientes de reacción 0.375/0.625
   y 0.42/0.58.

Prioridad media:

7. Revisar los límites de deflexión de E.060 usados (L/12 en vigas flexurales).
8. Revisar la combinación 1.4D + 1.7L y el 10% de mayoración de zapata.
9. Revisar el aviso de vano (> 1.5 m o > 50 % del tramo) y la altura asumida de
   2.1 m para el metrado de vanos.

---

## 13. Cómo actualizar una regla

1. Editar `src/engine/reglas/reglas-estructurales.json`.
2. Si el ingeniero la revisó, cambiar `estado` a `validado` y anotar la fecha y
   el revisor en `nota`.
3. Actualizar la fila correspondiente de este documento.
4. Correr:

```bash
npm test
npx tsc -b
npx oxlint src
npm run build
```

5. Si la regla cambia un valor esperado, actualizar los tests "golden" de
   `src/engine/modelo/predimensionar.test.ts` y explicar el cambio en
   `HANDOFF.md`.
