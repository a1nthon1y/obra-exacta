# Estudio del informe `INFORME GUIA ANALISIS 1.pdf`

> **Qué es:** trabajo académico de “Análisis Estructural 1” (Universidad
> Continental, grupo 8), titulado *“Informe: estructuración, predimensionamiento
> y metrado de cargas”*. Tiene 85 páginas y describe una vivienda de cuatro
> niveles en Yaután, Casma, Áncash. **No es una norma, no está firmado por un
> ingeniero y varias de sus páginas de cálculo son imágenes no auditables.**
>
> **Cómo se usó:** como referencia técnica y contraste con nuestro
> predimensionado. No se copiaron valores sin verificarlos contra el RNE.

> **Estado vigente (18/12/2026):** reglas `2026.12-f0.5`. El producto mantiene
> **Casa 1–2 pisos** como envolvente de predimensionado orientativo y
> **Edificio 3–5 pisos** solo como metrado por piso con planos (sin sugerencias
> estructurales automáticas). Este informe describe una vivienda de 4 niveles:
> sirve de contraste, no de fuente para extender el predimensionado a 3–5 pisos.

---

## 1. Resumen técnico del informe

| Tema | Lo que plantea |
|---|---|
| Uso y altura | Vivienda de 4 niveles (el texto alterna “unifamiliar” y “multifamiliar”) |
| Ubicación | Yaután, Casma, Áncash; zona sísmica alta |
| Suelo | Granular, con `q_adm` propuesta de 1.50 a 2.00 kg/cm²; cimentación superficial |
| Sistema | Pórticos de concreto armado con losas aligeradas unidireccionales |
| Material | `f'c = 210 kg/cm²`; acero `fy = 4200 kg/cm²` |
| Categoría | C (vivienda), `U = 1.0` |
| Losa | Luz crítica 5.25 m; `H = L/25` = 0.21 m y adopta **25 cm**; peso 350 kg/m² |
| Vigas | Categoría C: `h = L/12` (A: L/10, B: L/11). Peralte crítico 0.4134 m → **0.45 m** en un eje y 0.4337 m → **0.50 m** en el otro; `b = 0.5·h` con base mínima **0.25 m** |
| Columnas | Central: `A = P_serv/(0.45·f'c)`; excéntrica/esquinera: `A = P_serv/(0.35·f'c)`; `P_serv = P·A_trib·N`, con `P = 1000 kg/m²` (categoría C) y `f'c = 210 kg/cm²`. Mínimo 1000 cm²; adopta **30 × 40 cm**; criterio “columna fuerte, viga débil” |
| Cargas | CM: losa 350 kg/m² + acabados 100 kg/m² + peso propio; CV: según uso |
| Análisis | Franja de losa por Slope Deflection y pórtico por Cross; comparación con SAP2000 (error 0.15% en la losa) |
| Metrado | Metrado de **cargas** en losa, vigas y columnas; no es metrado de materiales ni diseño de refuerzo |

---

## 2. Lo que el informe confirma de nuestro criterio

1. **Losa aligerada unidireccional** con viguetas en el lado corto y diafragma
   rígido. Es el mismo supuesto de `geometria.ts`.
2. **Vigas de pórtico con `h ≈ L/12`**, base mínima 25 cm y peralte redondeado a
   5 cm. Coincide con `VIGA.divisorDeflexionPorticos = 12`,
   `bPorticos = 25` y `hMinimaPorticos = 40`.
3. **Columnas de pórtico gobernadas por carga axial y mínimos de vivienda**;
   para 4 pisos llega a 30 × 40 cm. Nuestro motor usa una sección cuadrada
   conservadora y, además, **siempre deriva pórticos a ingeniero**.
4. **La losa de 25 cm pesa 350 kg/m²** según E.020. Esto fue el hallazgo más
   importante: nuestro motor estaba usando solo el volumen de concreto.
5. **Una casa de 4 pisos con pórticos requiere análisis sísmico, de deriva y de
   torsión**. El informe no los desarrolla, pero su propia complejidad confirma
   que 3+ pisos y pórticos deben quedar fuera de la envolvente automática.
6. **`q_adm` de 1.50–2.00 kg/cm² para suelo granular** es coherente con nuestro
   rango “intermedio/duro” y con la opción de presión manual.

---

## 3. Diferencias y puntos que no se copiaron

| Tema | Informe | Nuestro motor | Decisión |
|---|---|---|---|
| Losa de 5.25 m | 25 cm | 22 cm (tabla práctica ≤ 5.5 m) | **No se cambió.** Nuestra tabla es una regla de obra; el informe es más conservador. Queda como tema de validación de deflexión con ingeniero. |
| Columnas de pórtico | 30 × 40 cm para 4 pisos | Cuadrada, mínimo 25 cm, `Ag ≥ Pu/(0.25 f'c)` | **No se cambió.** Pórticos siempre devuelven `requiereIngeniero`; la sección es referencial. |
| Carga viva | Usa “salas de archivo y cuarto de proyección” | 200 kg/m² para vivienda | **No se copió.** Es un error de ocupación del informe; E.020 Tabla 1 da 200 kg/m² para vivienda. |
| Peso de losa | 350 kg/m² para 25 cm | Antes 240 kg/m² (solo concreto) | **Corregido.** Ahora usa la tabla de E.020 Anexo 1. |
| Cimentación | Solo propone `q_adm`; no diseña | Cimiento corrido / zapata con `q_adm` | **Se mantiene.** El diseño real requiere estudio de suelos y verificación. |
| Análisis | Slope Deflection, Cross y SAP2000 | No hace análisis de pórtico | **Se mantiene.** El motor solo predimensiona y deriva. |
| Metrado | Cargas, no cantidades | Metrado de materiales F3 | **Se mantiene.** Son alcances distintos. |

---

## 4. Corrección aplicada: peso propio de la losa aligerada

### El problema

`cargas.ts` calculaba:

```text
pesoPropio = volumenConcretoLosa × 2400 kg/m³
```

Para 17 cm daba 192 kg/m² y para 25 cm daba 240 kg/m². Eso es solo el concreto:
no incluye los bloques de aligeramiento ni el mortero de las viguetas. El RNE
E.020, Anexo 1, establece para losa aligerada armada en una dirección:

| Espesor | Peso propio |
|---|---|
| 17 cm | 280 kg/m² |
| 20 cm | 300 kg/m² |
| 22 cm | 320 kg/m² (interpolado) |
| 25 cm | 350 kg/m² |
| 30 cm | 420 kg/m² |

La diferencia es de 88 a 150 kg/m², suficiente para subestimar columnas,
cimientos y carga total.

### La corrección

- Nueva regla `carga.pesoLosaAligerada` en
  `src/engine/reglas/reglas-estructurales.json`, con fuente y norma E.020.
- `cargas.ts` usa esa tabla y interpola linealmente para espesores intermedios.
- El volumen de concreto de `tablas.json` se conserva **solo para el metrado de
  materiales**; no se usa para la carga estructural.
- Tests actualizados en `cargas.test.ts`.

---

## 5. Debilidades del informe que conviene no repetir

1. **No es una fuente normativa.** Es un trabajo académico, sin firma de
   ingeniero ni revisión externa.
2. **Cita mal algunas normas.** Usa “NTP E.030” para el predimensionado de vigas;
   el predimensionado por deflexión corresponde a E.060.
3. **Error de ocupación.** Toma cargas vivas de “salas de archivo y cuarto de
   proyección” para una vivienda; eso sobreestima la carga viva y no es
   aplicable.
   **Inconsistencia en columnas:** el texto da `0.45 f'c` para columnas
   centrales, pero el cálculo a mano de las columnas “céntricas” E2 y D2 usa
   `0.35`; no cambia el resultado final porque en ambos casos gobierna el
   mínimo de 1000 cm² (se adopta 30 × 40 cm).
4. **No hace análisis sísmico.** No muestra peso sísmico, cortante basal,
   distribución por altura, derivas, torsión ni combinaciones de sismo.
5. **No verifica deflexiones** de losa y vigas; solo predimensiona y redondea.
6. **No diseña cimentación ni refuerzo.** No hay estudio de suelos, capacidad
   portante real, dimensionamiento de zapatas ni detalle de acero.
7. **El 0.15% de error con SAP2000 es local.** Corresponde a una franja de losa,
   no a la estructura completa.
8. **Cálculos en imágenes.** Muchas páginas no tienen texto extraíble, así que
   no se pueden auditar desde el PDF.
9. **Contradicción de uso.** Alterna vivienda unifamiliar y multifamiliar.
10. **No documenta combinaciones de carga** usadas en el análisis.

---

## 6. Qué queda pendiente en nuestro proyecto

1. **Validar la tabla de E.020 con un ingeniero** y decidir si 22 cm es
   suficiente para 5.25 m o si conviene subir a 25 cm en el límite de la tabla.
2. **Validar la densidad de muros E.070:** la fórmula 19.2b ya está
   implementada y descuenta la longitud neta de vanos, pero falta confirmar con
   un ingeniero el mapeo suelo→perfil E.030 (manual = S3 conservador), el
   denominador 56 (E.070 2006) vs. 60 (propuesta 2021) y el criterio de vanos.
   E.070 no tiene una “Tabla 2” de densidades; su Tabla 2 es de limitaciones de
   la unidad.
3. **Validar con un ingeniero las reglas f0.5:** solera sobre muro por E.070
   Art. 20.4 (h ≥ losa adyacente y mínimo 20 cm), tramo abierto h ≥ L/12,
   reacciones 0.375/0.625 (2 tramos) y 0.42/0.58 (3+), azotea accesible
   200 kg/m² e incremento de escalera en el balance global.
4. **F4 ya está cerrado** (clic en 3D, precarga exacta por elemento y “¿qué
   cambia si…?”). Queda pendiente la validación profesional/legal y las pruebas
   en teléfono real/offline.

### Ya aplicado a partir del informe

- **Densidad de muros E.070 19.2b:** `ΣL·t/Ap ≥ Z·U·S·N/56`, con `Z`, `U` y `S`
  de E.030 2018, solo muros de `L ≥ 1.2 m` neta, y estados `ok`, `warn` (90–100 %
  del mínimo) y `bad`. Un `bad` deriva a ingeniero. Versión `2026.12-f0.3`;
  desde `2026.12-f0.5` descuenta vanos y usa perfil S1/S2/S3 (manual = S3).
- **Aviso de deflexión:** una losa de 22 cm con luz > 5.0 m queda en `warn`
  (no bloquea). El texto recuerda que E.060 pediría ~L/20 para losa simplemente
  apoyada y que el informe usa 25 cm. Reglas `losa.avisoDeflexionEspesor` y
  `losa.avisoDeflexionLuz` (introducidas en `2026.12-f0.2`).
- **Desglose de cargas visible:** losa muerta/viva, vigas, muros y columnas, con
  totales D/L y última; aclara que la losa muerta incluye bloques de
  aligeramiento (E.020 Anexo 1).
- **Brief para el ingeniero:** incluye el desglose y un checklist de
  estructuración, losa/deflexión, vigas, columnas, muros E.070,
  cimentación/E.050, sismo E.030 y refuerzo.
- **Cierre f0.5 (18/12/2026):** solera sobre muro regida por E.070 Art. 20.4
  (no L/16), tramos abiertos L/12, reacciones de vigas continuas por número de
  tramos, azotea accesible con 200 kg/m², incremento de escalera sumado una sola
  vez al balance, muros omitibles con vanos netos y pruebas de regresión. La UI
  bloquea metrado/PDF si el borrador es inválido y muestra el último modelo
  válido con aviso.
- **Cierre Fase 1 de producto (18/12/2026):** alcance explícito casa 1–2 vs
  Edificio 3–5 en UI: hook central `useModoEdificio`, siete calculadoras sin
  “Sugiéreme” en modo Edificio, aviso de solo metrado con planos, salida a modo
  casa en `ProyectoActivoBar`, portada con dos caminos y `Edificio` sin promesa
  de predimensionado. 201 tests verdes.

---

## 7. Conclusión

El informe sirve como **caso de contraste**, no como norma. Confirma la lógica
general de losa aligerada, vigas de pórtico y columnas por carga axial, y deja
una lección concreta: la carga muerta de la losa aligerada debe incluir los
bloques, no solo el concreto. Esa corrección ya está aplicada.

No se adoptaron sus 25 cm de losa, sus 30 × 40 cm de columna ni sus cargas vivas
porque el informe tiene errores de cita y de ocupación, y porque nuestro producto
no diseña pórticos de 4 pisos: los deriva a un ingeniero.
