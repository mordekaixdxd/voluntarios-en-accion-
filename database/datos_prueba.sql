-- =====================================================================
-- Datos de prueba de Voluntarios en Acción
-- Ejecutar DESPUÉS de MySQL.sql (en Workbench: abrir y ejecutar todo con el rayo).
-- Las fechas se calculan desde HOY, así las emergencias activas siempre están vigentes.
-- Se puede ejecutar de nuevo: primero borra los datos de prueba anteriores (ids desde 1001).
-- Todas las cuentas tienen la contraseña 12345678
-- =====================================================================
USE voluntariosEnAccion;
SET time_zone = '-03:00';   -- hora de Chile (la base en la nube viene en hora UTC)

-- ---------- Borrar datos de prueba anteriores ----------
DELETE FROM notificacion WHERE id_notificacion >= 1001 OR id_usuario >= 1001;
DELETE FROM advertencia WHERE id_advertencia >= 1001 OR id_voluntario >= 1001 OR id_organizacion >= 1001 OR id_postulacion >= 1001;
DELETE FROM voluntario_bloqueado WHERE id_voluntario >= 1001 OR id_organizacion >= 1001;
DELETE a FROM asistencia a JOIN postulacion p ON p.id_postulacion = a.id_postulacion
 WHERE p.id_postulacion >= 1001 OR p.id_tarea >= 1001 OR p.id_voluntario >= 1001;
DELETE FROM postulacion WHERE id_postulacion >= 1001 OR id_tarea >= 1001 OR id_voluntario >= 1001;
DELETE FROM tarea WHERE id_tarea >= 1001 OR id_emergencia >= 1001;
DELETE FROM emergencia WHERE id_emergencia >= 1001 OR id_organizacion >= 1001;
DELETE FROM trabajador_habilidad WHERE id_trabajador_organizacion >= 1001;
DELETE FROM trabajador_organizacion WHERE id_trabajador_organizacion >= 1001;
DELETE FROM organizacion WHERE id_organizacion >= 1001;
DELETE FROM voluntario_habilidad WHERE id_voluntario >= 1001;
DELETE FROM ficha_medica WHERE id_voluntario >= 1001;
DELETE FROM voluntariado WHERE id_voluntario >= 1001;
DELETE FROM usuario WHERE id_usuario >= 1001;

-- ---------- 8 voluntarios nuevos ----------
INSERT INTO usuario(id_usuario, correo, hash_contra, rol) VALUES
(1001, 'javiera.contreras@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'voluntario'),
(1002, 'sebastian.navarro@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'voluntario'),
(1003, 'antonia.silva@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'voluntario'),
(1004, 'benjamin.torres@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'voluntario'),
(1005, 'catalina.herrera@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'voluntario'),
(1006, 'joaquin.espinoza@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'voluntario'),
(1007, 'isidora.fuentes@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'voluntario'),
(1008, 'tomas.bravo@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'voluntario');
INSERT INTO voluntariado(id_voluntario, id_usuario, rut, nombres, apellido_paterno, apellido_materno, fecha_nacimiento,
    telefono, id_comuna, dias_disponibles, puede_trasladarse, contacto_emergencia, telefono_emergencia) VALUES
(1001, 1001, '19234567-7', 'Javiera', 'Contreras', 'Muñoz', '1997-03-08', '+56961112233', (SELECT id_comuna FROM comuna WHERE nombre = 'Santiago'), 'lunes,miercoles,viernes,sabado', TRUE, 'Rosa Muñoz (madre)', '+56961112234'),
(1002, 1002, '20345678-6', 'Sebastián', 'Navarro', 'Díaz', '2001-07-19', '+56962223344', (SELECT id_comuna FROM comuna WHERE nombre = 'Peñalolén'), 'sabado,domingo', TRUE, 'Luis Navarro (padre)', '+56962223345'),
(1003, 1003, '18456789-K', 'Antonia', 'Silva', 'Reyes', '1994-12-02', '+56963334455', (SELECT id_comuna FROM comuna WHERE nombre = 'Providencia'), 'martes,jueves,sabado', FALSE, 'Pablo Reyes (pareja)', '+56963334456'),
(1004, 1004, '19567890-1', 'Benjamín', 'Torres', 'Castro', '1999-05-27', '+56964445566', (SELECT id_comuna FROM comuna WHERE nombre = 'San Bernardo'), 'viernes,sabado,domingo', TRUE, 'Ana Castro (madre)', '+56964445567'),
(1005, 1005, '17678901-8', 'Catalina', 'Herrera', 'Pino', '1990-09-14', '+56965556677', (SELECT id_comuna FROM comuna WHERE nombre = 'Maipú'), 'lunes,martes,miercoles,jueves,viernes', FALSE, 'Mario Herrera (hermano)', '+56965556678'),
(1006, 1006, '20789012-K', 'Joaquín', 'Espinoza', 'Vera', '2003-01-30', '+56966667788', (SELECT id_comuna FROM comuna WHERE nombre = 'Puente Alto'), 'jueves,viernes,sabado,domingo', TRUE, 'Claudia Vera (madre)', '+56966667789'),
(1007, 1007, '21890123-9', 'Isidora', 'Fuentes', 'Lagos', '2004-04-11', '+56967778899', (SELECT id_comuna FROM comuna WHERE nombre = 'La Florida'), 'sabado', FALSE, 'Ramón Fuentes (padre)', '+56967778890'),
(1008, 1008, '16901234-2', 'Tomás', 'Bravo', 'Saavedra', '1987-10-05', '+56968889900', (SELECT id_comuna FROM comuna WHERE nombre = 'Recoleta'), 'lunes,sabado,domingo', TRUE, 'Elena Saavedra (esposa)', '+56968889901');
INSERT INTO voluntario_habilidad(id_voluntario, id_habilidad) VALUES
(1001, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo psicológico')),
(1001, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Atención de público')),
(1001, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de niños')),
(1002, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo en incendios')),
(1002, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Esfuerzo físico')),
(1002, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Conducción')),
(1003, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Enfermería o paramédico')),
(1003, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Primeros auxilios')),
(1004, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Construcción')),
(1004, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Remoción de escombros')),
(1004, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Esfuerzo físico')),
(1005, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cocina')),
(1005, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Centro de acopio')),
(1005, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística')),
(1006, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Comunicaciones por radio')),
(1006, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Conducción profesional')),
(1006, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Conducción')),
(1007, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de animales')),
(1007, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Atención de público')),
(1008, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Traducción o lengua de señas')),
(1008, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de adultos mayores'));
INSERT INTO ficha_medica(id_voluntario, alergias, grupo_sanguineo, limitaciones) VALUES
(1001, NULL, 'O-', NULL),
(1003, 'Mariscos', 'A-', NULL),
(1005, NULL, 'B+', 'esfuerzo_fisico'),
(1008, 'Polen', 'AB+', 'altura');
-- ---------- 5 organizaciones nuevas (3 verificadas, 1 pendiente, 1 rechazada) ----------
INSERT INTO organizacion(id_organizacion, rut, nombre, nombre_fantasia, descripcion, telefono, id_comuna, direccion,
    razon_social, tipo, estado_verificado, fecha_verificacion) VALUES
(1001, '65345678-6', 'Fundación Manos Solidarias', 'Manos Solidarias', 'Apoyo a familias afectadas por incendios urbanos en el centro de Santiago.', '+56222334455', (SELECT id_comuna FROM comuna WHERE nombre = 'Santiago'), 'Calle Esperanza 820', 'Fundación Manos Solidarias de Santiago', 'Fundación', 'verificado', DATE_SUB(NOW(), INTERVAL 90 DAY)),
(1002, '65456789-1', 'ONG Alerta Cordillera', 'Alerta Cordillera', 'Búsqueda, rescate y prevención en la precordillera.', '+56223445566', (SELECT id_comuna FROM comuna WHERE nombre = 'Peñalolén'), 'Av. Grecia 8735', 'Organización No Gubernamental Alerta Cordillera', 'ONG', 'verificado', DATE_SUB(NOW(), INTERVAL 90 DAY)),
(1003, '65567890-5', 'Corporación Red de Apoyo Sur', 'Red Sur', 'Coordinación de voluntarios en emergencias del sector sur.', '+56224556677', (SELECT id_comuna FROM comuna WHERE nombre = 'San Bernardo'), 'Eyzaguirre 1150', 'Corporación Red de Apoyo Sur', 'Corporación', 'verificado', DATE_SUB(NOW(), INTERVAL 90 DAY)),
(1004, '65678901-8', 'Agrupación Vecinos Unidos de Lo Prado', 'Vecinos Unidos', 'Vecinos que se organizan para ayudar en temporales.', '+56225667788', (SELECT id_comuna FROM comuna WHERE nombre = 'Lo Prado'), 'Pasaje Las Camelias 233', 'Agrupación Vecinal Vecinos Unidos de Lo Prado', 'Asociación', 'pendiente', NULL),
(1005, '65789012-K', 'Asociación Ayuda Animal Quilicura', NULL, NULL, '+56226778899', (SELECT id_comuna FROM comuna WHERE nombre = 'Quilicura'), 'Av. Manuel Antonio Matta 600', 'Asociación de Ayuda Animal Quilicura', 'Asociación', 'rechazado', DATE_SUB(NOW(), INTERVAL 90 DAY));
INSERT INTO usuario(id_usuario, correo, hash_contra, rol) VALUES
(1011, 'contacto@manossolidarias.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1012, 'coordinacion@manossolidarias.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1013, 'voluntariado@manossolidarias.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1014, 'jefatura@alertacordillera.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1015, 'operaciones@alertacordillera.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1016, 'brigada@alertacordillera.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1017, 'direccion@redapoyosur.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1018, 'gestion@redapoyosur.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1019, 'vecinosunidos.loprado@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion'),
(1020, 'ayudaanimal.quilicura@correo.cl', '$2b$10$LLOQChnEqOjGQ.CKw1eKUetUv9LtSxNqfWMBYBTUBU8TPXbBvAHei', 'organizacion');
INSERT INTO trabajador_organizacion(id_trabajador_organizacion, id_usuario, id_organizacion, id_tipo_cargo, rut,
    nombres, apellido_paterno, apellido_materno, telefono) VALUES
(1011, 1011, 1001, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), '13456789-9', 'Andrea', 'Lagos', 'Vidal', '+56971112233'),
(1012, 1012, 1001, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Administrador'), '15567890-9', 'Felipe', 'Ortiz', 'Mora', '+56972223344'),
(1013, 1013, 1001, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Trabajador'), '18678901-6', 'Sofía', 'Rivas', 'Paredes', '+56973334455'),
(1014, 1014, 1002, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), '12789012-9', 'Marcelo', 'Vega', 'Cortés', '+56974445566'),
(1015, 1015, 1002, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Administrador'), '16890123-2', 'Daniela', 'Soto', 'Aravena', '+56975556677'),
(1016, 1016, 1002, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Trabajador'), '19901234-7', 'Cristóbal', 'Díaz', 'Ibáñez', '+56976667788'),
(1017, 1017, 1003, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), '11234567-1', 'Patricia', 'Molina', 'Sepúlveda', '+56977778899'),
(1018, 1018, 1003, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Administrador'), '15345678-K', 'Gonzalo', 'Pizarro', 'Rojas', '+56978889900'),
(1019, 1019, 1004, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), '14456789-7', 'Luis', 'Cárcamo', 'Toro', '+56979990011'),
(1020, 1020, 1005, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), '13567890-2', 'Marta', 'Reyes', 'Salinas', '+56970001122');
INSERT INTO trabajador_habilidad(id_trabajador_organizacion, id_habilidad) VALUES
(1011, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística')),
(1012, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo psicológico')),
(1012, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Primeros auxilios')),
(1013, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de niños')),
(1014, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Comunicaciones por radio')),
(1015, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Primeros auxilios')),
(1015, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Conducción')),
(1016, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Esfuerzo físico')),
(1016, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo en incendios')),
(1017, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística')),
(1018, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Construcción'));
-- ---------- Emergencias: activas, en revisión, borrador y cerradas (ya terminadas) ----------
INSERT INTO emergencia(id_emergencia, id_organizacion, id_encargado, id_creador, titulo, id_clasificacion_emergencia, gravedad,
    id_comuna, punto_encuentro, fecha_inicio, fecha_termino, estado, fecha_publicacion, observacion_revision, descripcion) VALUES
(1001, 1, 2, 1, 'Incendio forestal en San José de Maipo', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Incendio forestal'), 'critica', (SELECT id_comuna FROM comuna WHERE nombre = 'San José de Maipo'), 'Plaza de San José de Maipo, frente a la municipalidad', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -1 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 3 DAY), '20:00:00'), 'activa', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -1 DAY), '09:00:00'), NULL, 'Incendio activo en la ladera del sector El Toyo. Se necesitan brigadistas para cortafuegos, apoyo de hidratación y traslado.'),
(1002, 1, 2, 1, 'Aluvión en El Manzano', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Inundación o aluvión'), 'alta', (SELECT id_comuna FROM comuna WHERE nombre = 'San José de Maipo'), 'Escuela El Manzano', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -20 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -17 DAY), '20:00:00'), 'cerrada', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -20 DAY), '08:30:00'), NULL, 'Aluvión afectó 30 viviendas. Limpieza de barro y entrega de kits.'),
(1012, 1, 2, 1, 'Limpieza de canales en Pirque', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Inundación o aluvión'), 'media', (SELECT id_comuna FROM comuna WHERE nombre = 'Pirque'), 'Plaza de Pirque', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '00:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '18:00:00'), 'revision', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '08:00:00'), NULL, 'Canales tapados por el temporal amenazan con desbordarse sobre las casas. Se necesita una persona para coordinar la limpieza.'),
(1003, 2, 5, 4, 'Centro de acopio por temporal de lluvia', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Temporal'), 'media', (SELECT id_comuna FROM comuna WHERE nombre = 'La Florida'), 'Sede vecinal, Pasaje Los Aromos 455', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -2 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 5 DAY), '20:00:00'), 'activa', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -2 DAY), '10:00:00'), NULL, 'Familias del sector perdieron enseres por el temporal. Se reciben y clasifican donaciones y se cocina para los afectados.'),
(1004, 2, 5, 4, 'Operativo de invierno: frazadas y ollas comunes', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Temporal'), 'baja', (SELECT id_comuna FROM comuna WHERE nombre = 'La Florida'), 'Sede vecinal, Pasaje Los Aromos 455', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -40 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -33 DAY), '20:00:00'), 'cerrada', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -40 DAY), '09:00:00'), NULL, 'Olla común y visitas a adultos mayores durante la semana más fría del año.'),
(1005, 1001, 1012, 1011, 'Incendio urbano en Barrio Yungay', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Incendio urbano'), 'alta', (SELECT id_comuna FROM comuna WHERE nombre = 'Santiago'), 'Plaza Yungay', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -1 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 4 DAY), '20:00:00'), 'activa', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -1 DAY), '11:00:00'), NULL, 'Incendio en un cité dejó 12 familias damnificadas. Se necesita apoyo psicológico, remoción de escombros y cuidado de niños en el albergue.'),
(1006, 1001, 1012, 1011, 'Ola de calor: hidratación en la calle', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Otra'), 'media', (SELECT id_comuna FROM comuna WHERE nombre = 'Santiago'), 'Fundación Manos Solidarias, Calle Esperanza 820', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -60 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -58 DAY), '18:00:00'), 'cerrada', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -60 DAY), '10:00:00'), NULL, 'Reparto de agua y protector solar a personas en situación de calle.'),
(1009, 1002, 1015, 1014, 'Búsqueda de excursionistas en Quebrada de Macul', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Rescate'), 'critica', (SELECT id_comuna FROM comuna WHERE nombre = 'Peñalolén'), 'Acceso Parque Natural Quebrada de Macul', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '06:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '20:00:00'), 'activa', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '06:30:00'), NULL, 'Dos excursionistas no regresaron. Se arma una base de búsqueda con comunicaciones por radio y apoyo logístico.'),
(1010, 1002, 1015, 1014, 'Simulacro de evacuación por incendio', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Incendio forestal'), 'baja', (SELECT id_comuna FROM comuna WHERE nombre = 'Peñalolén'), 'Colegio Los Cerezos, Av. Grecia 8900', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 8 DAY), '14:00:00'), 'revision', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '08:00:00'), NULL, 'Simulacro con vecinos de la precordillera para practicar las rutas de evacuación.'),
(1011, 1002, 1015, 1014, 'Campaña de invierno 2026', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Temporal'), 'baja', (SELECT id_comuna FROM comuna WHERE nombre = 'Peñalolén'), 'Por definir', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 20 DAY), '18:00:00'), 'borrador', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 0 DAY), '08:00:00'), 'Falta indicar el punto de encuentro exacto y la dirección de entrega.', 'Recolección de ropa de abrigo y frazadas para familias de la comuna.'),
(1007, 1003, 1018, 1017, 'Inundación en San Bernardo', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Inundación o aluvión'), 'alta', (SELECT id_comuna FROM comuna WHERE nombre = 'San Bernardo'), 'Gimnasio municipal de San Bernardo', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -25 DAY), '07:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -21 DAY), '23:00:00'), 'cerrada', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -25 DAY), '07:30:00'), NULL, 'Desborde de canal inundó la población Lo Herrera. Sacos de arena y albergue.'),
(1008, 1003, 1018, 1017, 'Temporal de viento: retiro de árboles caídos', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Temporal'), 'media', (SELECT id_comuna FROM comuna WHERE nombre = 'San Bernardo'), 'Plaza de Armas de San Bernardo', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -10 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -8 DAY), '18:00:00'), 'cerrada', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -10 DAY), '08:00:00'), NULL, 'Ramas y árboles caídos bloquean pasajes del sector centro.');
INSERT INTO tarea(id_tarea, id_emergencia, titulo, descripcion, cupos_requeridos, horario_inicio, horario_termino,
    id_habilidad, requisito_obligatorio, instrucciones) VALUES
(1001, 1001, 'Cortafuegos sector El Toyo', 'Abrir líneas de cortafuego junto a CONAF.', 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo en incendios'), TRUE, 'Traer ropa de algodón y zapatos cerrados
Presentarse con el encargado en la plaza
No subir sin casco'),
(1002, 1001, 'Hidratación y primeros auxilios', 'Puesto de hidratación y atención básica a brigadistas.', 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '17:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Primeros auxilios'), FALSE, 'Llevar gorro y bloqueador
Registrar cada atención en la planilla'),
(1003, 1001, 'Traslado de brigadistas', 'Llevar brigadistas desde la plaza al sector El Toyo.', 2, DATE_FORMAT(DATE_ADD(NOW(), INTERVAL 60 MINUTE), '%Y-%m-%d %H:%i:00'), DATE_FORMAT(DATE_ADD(NOW(), INTERVAL 300 MINUTE), '%Y-%m-%d %H:%i:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Conducción'), FALSE, 'Presentarse con licencia de conducir
Revisar el vehículo antes de salir'),
(1004, 1002, 'Remoción de barro en viviendas', 'Sacar barro y escombros de las casas afectadas.', 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '15:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Remoción de escombros'), FALSE, 'Traer botas de agua y guantes'),
(1005, 1002, 'Entrega de kits de limpieza', 'Repartir kits casa por casa.', 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -18 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -18 DAY), '14:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística'), FALSE, 'Retirar los kits en la escuela'),
(1021, 1012, 'Coordinar cuadrilla de limpieza', 'Organizar a los vecinos que limpian el canal principal.', 1, DATE_FORMAT(DATE_ADD(NOW(), INTERVAL 60 MINUTE), '%Y-%m-%d %H:%i:00'), DATE_FORMAT(DATE_ADD(NOW(), INTERVAL 240 MINUTE), '%Y-%m-%d %H:%i:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Esfuerzo físico'), FALSE, 'Presentarse con el encargado en la plaza
Traer guantes y botas'),
(1006, 1003, 'Recepción y clasificación de donaciones', 'Recibir, ordenar y registrar lo que llega al centro de acopio.', 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Centro de acopio'), FALSE, 'Separar ropa, alimentos y artículos de aseo
Anotar cada donación en el cuaderno'),
(1007, 1003, 'Cocina comunitaria', 'Preparar almuerzo para 60 personas.', 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '11:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '15:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cocina'), FALSE, 'Usar delantal y pelo tomado'),
(1008, 1004, 'Olla común', 'Cocinar y servir almuerzo.', 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -38 DAY), '12:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -38 DAY), '15:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cocina'), FALSE, 'Llegar 15 minutos antes'),
(1009, 1004, 'Visita a adultos mayores', 'Llevar frazadas y conversar con adultos mayores solos.', 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -36 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -36 DAY), '13:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de adultos mayores'), FALSE, 'Ir siempre en parejas'),
(1010, 1005, 'Apoyo psicológico a familias', 'Contención emocional a las familias en el albergue.', 3, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '18:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo psicológico'), TRUE, 'Presentarse con la coordinadora del albergue
No tomar fotos de las familias'),
(1011, 1005, 'Remoción de escombros', 'Sacar escombros del cité con supervisión de bomberos.', 6, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 2 DAY), '13:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Remoción de escombros'), FALSE, 'Traer guantes gruesos y mascarilla'),
(1012, 1005, 'Cuidado de niños en albergue', 'Actividades con los niños mientras sus familias hacen trámites.', 2, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '14:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '19:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de niños'), FALSE, 'Llevar materiales para dibujar'),
(1013, 1006, 'Reparto de agua', 'Recorrido por el centro repartiendo agua.', 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -59 DAY), '11:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -59 DAY), '16:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística'), FALSE, 'Usar gorro y bloqueador'),
(1017, 1009, 'Comunicaciones por radio en base', 'Mantener contacto con los equipos de búsqueda.', 2, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '07:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '15:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Comunicaciones por radio'), TRUE, 'Traer radio propia si tienes
Reportar cada 30 minutos'),
(1018, 1009, 'Apoyo logístico en base', 'Preparar comida, agua y linternas para los equipos.', 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '07:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 1 DAY), '19:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística'), FALSE, 'Traer ropa abrigada'),
(1019, 1010, 'Guía de evacuación', 'Guiar a los vecinos por la ruta de evacuación.', 10, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 7 DAY), '13:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Atención de público'), FALSE, 'Usar chaleco reflectante'),
(1020, 1011, 'Recolección de ropa', 'Recibir y ordenar ropa de abrigo.', 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '14:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Centro de acopio'), FALSE, 'Separar por talla'),
(1014, 1007, 'Sacos de arena', 'Llenar y ubicar sacos de arena en el canal.', 8, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -24 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -24 DAY), '14:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Esfuerzo físico'), FALSE, 'Traer botas y guantes'),
(1015, 1007, 'Albergue municipal', 'Recibir a las familias en el gimnasio.', 4, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -23 DAY), '18:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -23 DAY), '23:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Atención de público'), FALSE, 'Registrar a cada familia'),
(1016, 1008, 'Retiro de ramas', 'Cortar y retirar ramas de los pasajes.', 5, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '13:00:00'), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Remoción de escombros'), FALSE, 'Traer guantes');
-- ---------- Postulaciones (pendientes, aceptadas, rechazadas y de emergencias ya terminadas) ----------
INSERT INTO postulacion(id_postulacion, id_voluntario, id_tarea, estado, motivo_rechazo, revisada_por, fecha_postulacion) VALUES
(1001, 1, 1002, 'aceptada', NULL, 2, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(1002, 4, 1001, 'aceptada', NULL, 2, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(1003, 1002, 1001, 'aceptada', NULL, 2, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(1004, 2, 1003, 'aceptada', NULL, 2, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1005, 1006, 1003, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1006, 1003, 1002, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1007, 3, 1002, 'rechazada', 'Los cupos del puesto de hidratación ya están cubiertos con personal de salud', 2, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(1008, 5, 1007, 'aceptada', NULL, 5, DATE_SUB(NOW(), INTERVAL 50 HOUR)),
(1009, 1005, 1006, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(1010, 1007, 1006, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(1011, 1, 1006, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1012, 1001, 1010, 'aceptada', NULL, 1012, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(1013, 1004, 1011, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(1014, 1008, 1012, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1015, 3, 1010, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1016, 1006, 1017, 'aceptada', NULL, 1015, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1017, 1002, 1018, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1018, 2, 1004, 'aceptada', NULL, 2, DATE_SUB(NOW(), INTERVAL 482 HOUR)),
(1019, 1004, 1004, 'aceptada', NULL, 2, DATE_SUB(NOW(), INTERVAL 482 HOUR)),
(1020, 4, 1004, 'aceptada', NULL, 2, DATE_SUB(NOW(), INTERVAL 482 HOUR)),
(1021, 1005, 1005, 'aceptada', NULL, 2, DATE_SUB(NOW(), INTERVAL 458 HOUR)),
(1022, 5, 1005, 'rechazada', 'La convocatoria fue cerrada', 2, DATE_SUB(NOW(), INTERVAL 458 HOUR)),
(1023, 5, 1008, 'aceptada', NULL, 5, DATE_SUB(NOW(), INTERVAL 938 HOUR)),
(1024, 1005, 1008, 'aceptada', NULL, 5, DATE_SUB(NOW(), INTERVAL 938 HOUR)),
(1025, 1008, 1009, 'aceptada', NULL, 5, DATE_SUB(NOW(), INTERVAL 914 HOUR)),
(1026, 1007, 1009, 'aceptada', NULL, 5, DATE_SUB(NOW(), INTERVAL 914 HOUR)),
(1027, 1001, 1013, 'aceptada', NULL, 1012, DATE_SUB(NOW(), INTERVAL 1442 HOUR)),
(1028, 1, 1013, 'aceptada', NULL, 1012, DATE_SUB(NOW(), INTERVAL 1442 HOUR)),
(1029, 1003, 1013, 'cancelada', NULL, NULL, DATE_SUB(NOW(), INTERVAL 1442 HOUR)),
(1030, 1004, 1014, 'aceptada', NULL, 1018, DATE_SUB(NOW(), INTERVAL 602 HOUR)),
(1031, 1002, 1014, 'aceptada', NULL, 1018, DATE_SUB(NOW(), INTERVAL 602 HOUR)),
(1032, 1001, 1015, 'aceptada', NULL, 1018, DATE_SUB(NOW(), INTERVAL 578 HOUR)),
(1033, 1008, 1015, 'aceptada', NULL, 1018, DATE_SUB(NOW(), INTERVAL 578 HOUR)),
(1034, 1004, 1016, 'aceptada', NULL, 1018, DATE_SUB(NOW(), INTERVAL 242 HOUR)),
(1035, 1002, 1016, 'aceptada', NULL, 1018, DATE_SUB(NOW(), INTERVAL 242 HOUR));
-- ---------- Horas registradas (llegada y salida) en las emergencias terminadas ----------
INSERT INTO asistencia(id_postulacion, hora_ingreso, hora_salida, horas, observaciones) VALUES
(1018, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '09:05:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '15:00:00'), 5.92, 'Saqué barro de 3 casas del pasaje 2'),
(1019, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '15:00:00'), 6.00, 'Remoción de barro y escombros en 4 viviendas'),
(1020, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '09:25:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '15:00:00'), 5.58, 'Apoyé en la limpieza del patio de la escuela'),
(1021, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -18 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -18 DAY), '14:00:00'), 4.00, 'Entregué 25 kits de limpieza casa por casa'),
(1023, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -38 DAY), '12:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -38 DAY), '15:00:00'), 3.00, 'Cociné y serví 80 almuerzos'),
(1024, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -38 DAY), '12:10:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -38 DAY), '15:00:00'), 2.83, 'Ayudé a servir y lavar ollas'),
(1025, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -36 DAY), '10:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -36 DAY), '13:00:00'), 3.00, 'Visité a 6 adultos mayores con frazadas'),
(1027, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -59 DAY), '11:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -59 DAY), '16:00:00'), 5.00, 'Repartí agua en la Alameda y Plaza de Armas'),
(1028, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -59 DAY), '11:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -59 DAY), '16:00:00'), 4.50, 'Repartí agua y bloqueador en el barrio Brasil'),
(1030, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -24 DAY), '08:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -24 DAY), '14:00:00'), 6.00, 'Llené y ubiqué sacos en el canal'),
(1031, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -24 DAY), '08:40:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -24 DAY), '14:00:00'), 5.33, 'Ubiqué sacos en la ribera norte'),
(1032, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -23 DAY), '18:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -23 DAY), '23:00:00'), 5.00, 'Registré a 15 familias en el albergue'),
(1033, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -23 DAY), '18:20:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -23 DAY), '23:00:00'), 4.67, 'Apoyé con lengua de señas a una familia sorda'),
(1034, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '09:00:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '13:00:00'), 4.00, 'Corté ramas en 3 pasajes'),
(1035, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '09:30:00'), TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '13:00:00'), 3.50, 'Retiré ramas del pasaje Los Olivos');
-- ---------- Advertencias por atraso ----------
-- Matías Rojas: 2 de 3 en Fundación Ayuda Maipo (si llega tarde a su próxima tarea, queda retirado)
-- Sebastián Navarro: 3 de 3 en Red de Apoyo Sur → bloqueado en esa organización
INSERT INTO advertencia(id_advertencia, id_voluntario, id_organizacion, id_postulacion, minutos_atraso, fecha) VALUES
(1001, 4, 1, NULL, 18, DATE_SUB(NOW(), INTERVAL 50 DAY)),
(1002, 4, 1, 1020, 25, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -19 DAY), '09:25:00')),
(1003, 1, 1001, 1028, 30, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -59 DAY), '11:30:00')),
(1004, 1002, 1003, NULL, 22, DATE_SUB(NOW(), INTERVAL 70 DAY)),
(1005, 1002, 1003, 1031, 40, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -24 DAY), '08:40:00')),
(1006, 1008, 1003, 1033, 20, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -23 DAY), '18:20:00')),
(1007, 1002, 1003, 1035, 30, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '09:30:00'));
INSERT INTO voluntario_bloqueado(id_voluntario, id_organizacion, motivo, fecha) VALUES
(1002, 1003, 'Retirado por 3 advertencias de atraso', TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '09:30:00'));

-- ---------- Notificaciones sin leer (la campana) ----------
INSERT INTO notificacion(id_notificacion, id_usuario, titulo, mensaje, enlace, leida, fecha) VALUES
(1001, 8, 'Nueva postulación', 'Joaquín Espinoza postuló a "Traslado de brigadistas" en "Incendio forestal en San José de Maipo".', 'GestionEmergencia.html?id=1001', FALSE, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(1002, 8, 'Nueva postulación', 'Antonia Silva postuló a "Hidratación y primeros auxilios" en "Incendio forestal en San José de Maipo".', 'GestionEmergencia.html?id=1001', FALSE, DATE_SUB(NOW(), INTERVAL 3 HOUR)),
(1003, 8, 'Emergencia por revisar', 'Daniela Morales te asignó la emergencia "Limpieza de canales en Pirque". Revísala para publicarla.', 'PanelOrganizacion.html', FALSE, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(1004, 1015, 'Emergencia por revisar', 'Marcelo Vega te asignó la emergencia "Simulacro de evacuación por incendio". Revísala para publicarla.', 'PanelOrganizacion.html', FALSE, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(1005, 1014, 'Emergencia devuelta', 'Daniela Soto devolvió "Campaña de invierno 2026": Falta indicar el punto de encuentro exacto y la dirección de entrega.', 'PanelOrganizacion.html', FALSE, DATE_SUB(NOW(), INTERVAL 30 MINUTE)),
(1006, 1, 'Organización por verificar', 'Agrupación Vecinos Unidos de Lo Prado se registró y espera tu aprobación.', 'AdminOrganizaciones.html', FALSE, DATE_SUB(NOW(), INTERVAL 5 HOUR)),
(1007, 2, 'Postulación aceptada', 'Fundación Ayuda Maipo te aceptó en "Hidratación y primeros auxilios". Recuerda marcar tu llegada a la hora.', 'EmergenciasVoluntariado.html', FALSE, DATE_SUB(NOW(), INTERVAL 20 HOUR)),
(1008, 3, 'Postulación aceptada', 'Fundación Ayuda Maipo te aceptó en "Traslado de brigadistas". Recuerda marcar tu llegada a la hora.', 'EmergenciasVoluntariado.html', FALSE, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(1009, 4, 'Postulación rechazada', 'Fundación Ayuda Maipo no pudo aceptarte en "Hidratación y primeros auxilios". Motivo: Los cupos del puesto de hidratación ya están cubiertos con personal de salud', 'EmergenciasVoluntariado.html', FALSE, DATE_SUB(NOW(), INTERVAL 20 HOUR)),
(1010, 1002, 'Fuiste retirado de las emergencias de Corporación Red de Apoyo Sur', 'Llegaste 30 minutos tarde por 3ª vez. Ya no puedes postular a las emergencias de Corporación Red de Apoyo Sur.', 'EmergenciasVoluntariado.html', FALSE, TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL -9 DAY), '09:31:00'));

-- Listo. Revisa las cuentas en el README (todas con contraseña 12345678).
