/*
 * Diccionario de productos habituales.
 * Sirve para autocompletar el nombre y proponer categoría, unidad y ubicación.
 * Formato: 'nombre': [categoría, unidad, ubicación]
 */
window.PRODUCTOS = (() => {
  const L = 'Lácteos y huevos', C = 'Carnes y pescados', F = 'Frutas y verduras', P = 'Pasta, arroz y legumbres',
    K = 'Conservas', A = 'Aceites, especias y salsas', D = 'Desayuno y dulces', B = 'Bebidas',
    Z = 'Congelados', H = 'Limpieza e higiene', O = 'Otros', PAN = 'Pan y bollería';
  const N = 'Nevera', DS = 'Despensa', CG = 'Congelador', OT = 'Otro';
  return {
    // Lácteos y huevos
    'Leche': [L, 'bricks', DS], 'Leche sin lactosa': [L, 'bricks', DS], 'Leche de avena': [L, 'bricks', DS],
    'Huevos': [L, 'unidades', N], 'Yogures': [L, 'unidades', N], 'Yogur griego': [L, 'unidades', N],
    'Queso': [L, 'paquetes', N], 'Queso rallado': [L, 'paquetes', N], 'Queso fresco': [L, 'unidades', N],
    'Mantequilla': [L, 'unidades', N], 'Nata para cocinar': [L, 'bricks', DS], 'Kéfir': [L, 'botellas', N],
    'Queso batido': [L, 'unidades', N], 'Mozzarella': [L, 'unidades', N],
    // Carnes y pescados
    'Pechuga de pollo': [C, 'kg', N], 'Pollo': [C, 'kg', N], 'Carne picada': [C, 'kg', N], 'Lomo de cerdo': [C, 'kg', N],
    'Ternera': [C, 'kg', N], 'Jamón serrano': [C, 'paquetes', N], 'Jamón cocido': [C, 'paquetes', N],
    'Pavo en lonchas': [C, 'paquetes', N], 'Chorizo': [C, 'unidades', N], 'Salchichas': [C, 'paquetes', N],
    'Bacon': [C, 'paquetes', N], 'Salmón': [C, 'kg', N], 'Merluza': [C, 'kg', N], 'Gambas': [C, 'kg', CG],
    'Lomo embuchado': [C, 'paquetes', N], 'Hamburguesas': [C, 'paquetes', N],
    // Frutas y verduras
    'Plátanos': [F, 'unidades', DS], 'Manzanas': [F, 'unidades', DS], 'Naranjas': [F, 'kg', DS], 'Limones': [F, 'unidades', DS],
    'Fresas': [F, 'paquetes', N], 'Uvas': [F, 'kg', N], 'Peras': [F, 'unidades', DS], 'Kiwis': [F, 'unidades', DS],
    'Aguacates': [F, 'unidades', DS], 'Tomates': [F, 'kg', DS], 'Lechuga': [F, 'unidades', N], 'Cebollas': [F, 'kg', DS],
    'Ajos': [F, 'unidades', DS], 'Patatas': [F, 'kg', DS], 'Zanahorias': [F, 'kg', N], 'Pimientos': [F, 'unidades', N],
    'Calabacín': [F, 'unidades', N], 'Pepino': [F, 'unidades', N], 'Brócoli': [F, 'unidades', N], 'Espinacas': [F, 'paquetes', N],
    'Champiñones': [F, 'paquetes', N], 'Berenjena': [F, 'unidades', N], 'Puerros': [F, 'unidades', N],
    // Pasta, arroz y legumbres
    'Arroz': [P, 'kg', DS], 'Arroz integral': [P, 'kg', DS], 'Espaguetis': [P, 'paquetes', DS], 'Macarrones': [P, 'paquetes', DS],
    'Pasta': [P, 'paquetes', DS], 'Fideos': [P, 'paquetes', DS], 'Lentejas': [P, 'kg', DS], 'Garbanzos': [P, 'kg', DS],
    'Alubias': [P, 'kg', DS], 'Quinoa': [P, 'paquetes', DS], 'Cuscús': [P, 'paquetes', DS], 'Harina': [P, 'kg', DS],
    'Pan rallado': [P, 'paquetes', DS],
    // Pan y bollería
    'Pan': [PAN, 'unidades', DS], 'Pan de molde': [PAN, 'paquetes', DS], 'Tortitas de arroz': [PAN, 'paquetes', DS],
    'Tortillas de trigo': [PAN, 'paquetes', DS], 'Picos': [PAN, 'paquetes', DS],
    // Conservas
    'Atún': [K, 'latas', DS], 'Sardinas': [K, 'latas', DS], 'Mejillones': [K, 'latas', DS], 'Tomate frito': [K, 'botes', DS],
    'Tomate triturado': [K, 'latas', DS], 'Garbanzos cocidos': [K, 'botes', DS], 'Lentejas cocidas': [K, 'botes', DS],
    'Maíz': [K, 'latas', DS], 'Aceitunas': [K, 'latas', DS], 'Pimientos del piquillo': [K, 'latas', DS],
    'Espárragos': [K, 'botes', DS], 'Caldo de pollo': [K, 'bricks', DS], 'Gazpacho': [K, 'bricks', N],
    // Aceites, especias y salsas
    'Aceite de oliva': [A, 'botellas', DS], 'Aceite de girasol': [A, 'botellas', DS], 'Vinagre': [A, 'botellas', DS],
    'Sal': [A, 'paquetes', DS], 'Pimienta': [A, 'botes', DS], 'Pimentón': [A, 'botes', DS], 'Orégano': [A, 'botes', DS],
    'Comino': [A, 'botes', DS], 'Mayonesa': [A, 'botes', N], 'Ketchup': [A, 'botes', N], 'Mostaza': [A, 'botes', N],
    'Salsa de soja': [A, 'botellas', DS], 'Azúcar': [A, 'kg', DS], 'Levadura': [A, 'paquetes', DS],
    // Desayuno y dulces
    'Café': [D, 'paquetes', DS], 'Café en cápsulas': [D, 'paquetes', DS], 'Cacao en polvo': [D, 'botes', DS],
    'Cereales': [D, 'paquetes', DS], 'Copos de avena': [D, 'paquetes', DS], 'Galletas': [D, 'paquetes', DS],
    'Mermelada': [D, 'botes', DS], 'Miel': [D, 'botes', DS], 'Té': [D, 'paquetes', DS], 'Infusiones': [D, 'paquetes', DS],
    'Chocolate': [D, 'unidades', DS], 'Crema de cacahuete': [D, 'botes', DS], 'Frutos secos': [D, 'paquetes', DS],
    'Proteína en polvo': [D, 'botes', DS],
    // Bebidas
    'Agua': [B, 'botellas', DS], 'Agua con gas': [B, 'botellas', DS], 'Cerveza': [B, 'latas', DS], 'Vino tinto': [B, 'botellas', DS],
    'Vino blanco': [B, 'botellas', N], 'Refresco de cola': [B, 'latas', DS], 'Zumo de naranja': [B, 'bricks', DS],
    'Bebida isotónica': [B, 'botellas', DS],
    // Congelados
    'Guisantes congelados': [Z, 'paquetes', CG], 'Verduras congeladas': [Z, 'paquetes', CG], 'Pizza congelada': [Z, 'unidades', CG],
    'Helado': [Z, 'unidades', CG], 'Patatas fritas congeladas': [Z, 'paquetes', CG], 'Croquetas': [Z, 'paquetes', CG],
    'Varitas de merluza': [Z, 'paquetes', CG], 'Hielo': [Z, 'paquetes', CG], 'Calamares a la romana': [Z, 'paquetes', CG],
    // Limpieza e higiene
    'Detergente': [H, 'botellas', OT], 'Suavizante': [H, 'botellas', OT], 'Lavavajillas': [H, 'botellas', OT],
    'Pastillas lavavajillas': [H, 'paquetes', OT], 'Lejía': [H, 'botellas', OT], 'Friegasuelos': [H, 'botellas', OT],
    'Papel higiénico': [H, 'paquetes', OT], 'Papel de cocina': [H, 'paquetes', OT], 'Bolsas de basura': [H, 'paquetes', OT],
    'Estropajos': [H, 'paquetes', OT], 'Gel de ducha': [H, 'botellas', OT], 'Champú': [H, 'botellas', OT],
    'Pasta de dientes': [H, 'unidades', OT], 'Desodorante': [H, 'unidades', OT], 'Papel de aluminio': [H, 'unidades', OT],
    'Film transparente': [H, 'unidades', OT], 'Servilletas': [H, 'paquetes', OT], 'Pañuelos': [H, 'paquetes', OT],
    // Otros
    'Pilas': [O, 'paquetes', OT], 'Comida de mascota': [O, 'kg', OT]
  };
})();
