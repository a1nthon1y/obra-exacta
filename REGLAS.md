# Reglas del predimensionado estructural

> **Estado: borrador (`2026.12-f0.4`).** Ninguna regla está validada todavía por un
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

Fuera de la envolvente: 3+ pisos, plantas irregulares, voladizos, sótanos,
losa en dos direcciones, muros de contención, terreno en ladera. En esos casos
la app no inventa una medida: genera un brief para el ingeniero.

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
5. En albañilería confinada se asume muro en todos los ejes; el muro baja
   directo al cimiento corrido y no carga la solera.
6. En pórticos se asume tabique de fachada sobre las vigas perimetrales; las
   columnas reciben las reacciones de las vigas.
7. La escalera se predimensiona aparte; su carga no se suma todavía al modelo
   global (limitación conocida del MVP).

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
| Peralte mínimo en confinada | 20 cm | **E.070** | por validar |
| Peralte mínimo en pórticos | 40 cm | **E.060** | por validar |
| Deflexión en confinada | h ≥ L/16 | **E.060** | por validar |
| Deflexión en pórticos | h ≥ L/12 | **E.060** | por validar |
| Luz máxima en confinada | 5.0 m | Envolvente de producto | por validar |
| Luz máxima en pórticos | 6.0 m | Envolvente de producto | por validar |
| Peralte máximo | 60 cm | Práctica | por validar |
| Redondeo de peralte | 5 cm | Práctica comercial | por validar |

El peralte se unifica por línea de eje: si un tramo de la misma línea necesita
más peralte, toda la línea usa el mayor. Así no quedan vigas de 25 y 35 cm
alternadas en el mismo eje.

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
| Longitud mínima de muro | 1.20 m | E.070 / criterio de San Bartolomé | por validar |
| Aviso de densidad | 90 % – 100 % del mínimo | Criterio de producto; E.070 | por validar |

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
| Manual (q_adm) | S2, supuesto | igual que intermedio |

Estados del chequeo:

- `ok`: ambas direcciones cumplen el mínimo.
- `warn`: ambas quedan entre el 90 % y el 100 % del mínimo.
- `bad`: alguna dirección queda por debajo del 90 %, o no hay muros útiles.
  Un `bad` hace `requiereIngeniero = true`.

Limitaciones: el modelo asume muros en todos los ejes, no descuenta vanos y usa
el denominador **56** de la versión 2006. La propuesta 2021 maneja 60; si se
adopta, el mínimo baja. Validar el mapeo suelo→perfil, el denominador y el
descuento de vanos con un ingeniero.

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

Si el desarrollo de la escalera no cabe en el paño, la app avisa que se
necesitan dos tramos con descanso; no cambia la geometría sola.

---

## 10. Chequeos de sistema

| Chequeo | Qué hace | Estado |
|---|---|---|
| Losas | Luz de vigueta ≤ 7.5 m; espesor ≥ 17 cm | implementado |
| Vigas | Luz ≤ 5/6 m; h ≥ L/16 o L/12; h ≤ 60 cm | implementado |
| Columnas | Mínimos de E.070/E.060; en pórticos `Ag ≥ Pu/(0.25 f'c)` | implementado |
| Muros | H/e ≤ 20; espesor ≥ 0.13 m | implementado |
| Cimientos | Ancho/lado dentro de rango; `q_adm` presente | implementado |
| Regularidad | Relación de planta y de paños | implementado |
| Densidad de muros | Fórmula 19.2b; `ok` / `warn` (90–100 %) / `bad` (<90 % o sin muros) | implementado |
| Balance de losa | La carga de cada paño debe cuadrar con la asignada a vigas (±1%) | implementado |
| Escalera | Huella, contrahuella, Blondel, altura de tramo | implementado |

Cualquier chequeo en `bad` hace que `requiereIngeniero = true` y la app debe
mostrar los motivos.

---

## 11. Supuestos y limitaciones del MVP

1. Planta rectangular con ejes regulares (se aceptan ejes personalizados, pero
   no plantas en L/T).
2. Una misma planta repetida en todos los niveles.
3. Muros en todos los ejes para confinada; el usuario todavía no puede apagar
   ejes.
4. Escalera en el primer paño; su carga no se suma al modelo global.
5. No se calcula sismo, deriva, torsión ni punzonamiento. Solo se avisa.
6. No se importan planos CAD/BIM.
7. El metrado desde el modelo (F3) estima materiales con supuestos de armado y
   no incluye acabados, instalaciones ni movimiento de tierras adicional.

---

## 12. Pendientes de validación con ingeniero

Prioridad alta:

1. **Densidad mínima de muros**: validar el mapeo suelo→perfil E.030, el
   denominador 56 (E.070 2006) vs. 60 (propuesta 2021) y el descuento de vanos.
   La fórmula 19.2b ya está implementada; no existe una “Tabla 2” de densidades.
2. **Cargas muertas**: confirmar acabados, tabiques y peso de albañilería con
   un APU real.
3. **Cimentación**: confirmar anchos mínimos/máximos y la profundidad de 0.80 m
   para el contexto peruano.
4. **Pórticos**: definir hasta dónde puede llegar la app sin un análisis
   estructural (hoy: siempre deriva).
5. **Escalera**: confirmar el ancho mínimo y la regla de dos tramos.

Prioridad media:

6. Revisar los límites de deflexión de E.060 usados (L/16 y L/12).
7. Revisar la combinación 1.4D + 1.7L y el 10% de mayoración de zapata.
8. Definir el tratamiento de la carga de escalera en el modelo global.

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
