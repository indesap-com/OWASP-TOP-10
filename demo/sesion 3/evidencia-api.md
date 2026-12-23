# Pruebas de seguridad de la API: antes y después

Ambas ejecuciones usaron `node --test --test-reporter=tap api.test.js` desde `demo/sesion 3`, con las mismas nueve pruebas y datos ficticios en memoria. Estos son los resultados de cada caso.

## Antes de corregir los controles · código de salida 1

```text
not ok 1 - PS-02 · el dueño lee su factura y la API devuelve los campos públicos
not ok 2 - PS-02 · una factura ajena e inexistente producen el mismo 404
not ok 3 - PS-03 · los identificadores fuera de formato o rango se rechazan sin devolver datos
not ok 4 - PS-03 · SQLite recibe SQL estable y recibe el ID y el dueño como parámetros
not ok 5 - Validación · el perfil rechaza nombre de tipo, longitud y formato incorrectos
not ok 6 - Campos permitidos · se guarda el nombre y se conserva el rol
not ok 7 - Campos permitidos · un campo adicional rechaza la actualización completa
not ok 8 - Errores genéricos · la referencia de respuesta correlaciona el registro interno seguro
not ok 9 - Validación · el perfil acepta un nombre de 60 letras y conserva el rol
# tests 9
# pass 0
# fail 9
```

## Después de corregir los controles · código de salida 0

```text
ok 1 - PS-02 · el dueño lee su factura y la API devuelve los campos públicos
ok 2 - PS-02 · una factura ajena e inexistente producen el mismo 404
ok 3 - PS-03 · los identificadores fuera de formato o rango se rechazan sin devolver datos
ok 4 - PS-03 · SQLite recibe SQL estable y recibe el ID y el dueño como parámetros
ok 5 - Validación · el perfil rechaza nombre de tipo, longitud y formato incorrectos
ok 6 - Campos permitidos · se guarda el nombre y se conserva el rol
ok 7 - Campos permitidos · un campo adicional rechaza la actualización completa
ok 8 - Errores genéricos · la referencia de respuesta correlaciona el registro interno seguro
ok 9 - Validación · el perfil acepta un nombre de 60 letras y conserva el rol
# tests 9
# pass 9
# fail 0
```
