/*
 * Productos con los que empieza la despensa la primera vez que alguien abre la app.
 * Solo se cargan si ese navegador no tiene datos guardados todavía: a quien ya la usa no le cambia nada.
 * Para cambiar la lista, edita las líneas de abajo: [nombre, cantidad, unidad, categoría, nota].
 * Unidades válidas: unidades, paquetes, latas, botellas, bricks, botes, kg, g, l, ml.
 */
window.DESPENSA_INICIAL = (() => {
  const lista = [
    ["Aceite de oliva virgen extra", 1, "botellas", "Aceites, especias y salsas", ""],
    ["Aceite de girasol", 1, "botellas", "Aceites, especias y salsas", ""],
    ["Macedonia", 2, "botes", "Conservas", "Frascos"],
    ["Sal", 1, "kg", "Aceites, especias y salsas", ""],
    ["Ajo molido", 1, "botes", "Aceites, especias y salsas", "Bote grande"],
    ["Ketchup", 1, "botes", "Aceites, especias y salsas", ""],
    ["Cayena", 1, "botes", "Aceites, especias y salsas", ""],
    ["Curry", 2, "botes", "Aceites, especias y salsas", ""],
    ["Pimentón picante", 1, "botes", "Aceites, especias y salsas", "Botecito"],
    ["Clavo de olor", 1, "botes", "Aceites, especias y salsas", "Botecito"],
    ["Salsa brava", 2, "botes", "Aceites, especias y salsas", ""],
    ["Orégano", 1, "botes", "Aceites, especias y salsas", "Botecito"],
    ["Croissants", 12, "unidades", "Pan y bollería", "1 bolsa de 12"],
    ["Azúcar", 5, "kg", "Aceites, especias y salsas", ""],
    ["Arroz", 5, "kg", "Pasta, arroz y legumbres", ""],
    ["Galletas Campurrianas", 3, "paquetes", "Desayuno y dulces", ""],
    ["Nata sin lactosa", 3, "bricks", "Lácteos y huevos", "1 paquete de 3"],
    ["Cacao puro", 1, "latas", "Desayuno y dulces", ""],
    ["Tomate triturado (lata grande)", 1, "latas", "Conservas", ""],
    ["Tomate triturado (lata pequeña)", 1, "latas", "Conservas", ""],
    ["Crema de cacahuete", 1, "botes", "Desayuno y dulces", ""],
    ["Aceitunas negras", 1, "latas", "Conservas", ""],
    ["Mermelada de tomate", 1, "botes", "Desayuno y dulces", ""],
    ["Mermelada de fresa", 1, "botes", "Desayuno y dulces", ""],
    ["Maíz", 6, "latas", "Conservas", "2 paquetes de 3"],
    ["Aceitunas rellenas de anchoa", 3, "latas", "Conservas", "1 paquete de 3"],
    ["Leche sin lactosa", 18, "bricks", "Lácteos y huevos", "3 paquetes de 6"]
  ];
  const cats = [...new Set(lista.map(r => r[3]))];
  return {
    categories: cats.map((name, i) => ({ id: 'c' + i, name })),
    items: lista.map(([name, qty, unit, cat, note], i) => ({ id: 'i' + i, name, qty, unit, cat: 'c' + cats.indexOf(cat), loc: 'Despensa', note }))
  };
})();
