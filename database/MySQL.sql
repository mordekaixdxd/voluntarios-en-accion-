CREATE DATABASE IF NOT EXISTS voluntariosEnAccion
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_general_ci;
USE voluntariosEnAccion;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS
    asistencia,
    postulacion,
    tarea,
    emergencia,
    clasificacion_emergencia,
    trabajador_organizacion,
    tipo_cargo,
    organizacion,
    ficha_medica,
    voluntario_habilidad,
    habilidad,
    voluntariado,
    usuario,
    comuna,
    sesion,
    notificacion,
    advertencia,
    voluntario_bloqueado,
    trabajador_habilidad,
    -- las tablas de abajo no se utilizaran
    tarea_habilidad, campana, campana_habilidad, aviso, documento_organizacion, region;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE comuna(
    id_comuna   INT AUTO_INCREMENT PRIMARY KEY,
    nombre      VARCHAR(100) NOT NULL UNIQUE
);

INSERT INTO comuna(nombre) VALUES
('Alhué'),('Buin'),('Calera de Tango'),('Cerrillos'),('Cerro Navia'),
('Colina'),('Conchalí'),('Curacaví'),('El Bosque'),('El Monte'),('Estación Central'),
('Huechuraba'),('Independencia'),('Isla de Maipo'),('La Cisterna'),('La Florida'),
('La Granja'),('La Pintana'),('La Reina'),('Lampa'),('Las Condes'),('Lo Barnechea'),('Lo Espejo'),('Lo Prado'),
('Macul'),('Maipú'),('María Pinto'),('Melipilla'),('Ñuñoa'),('Padre Hurtado'),('Paine'),('Pedro Aguirre Cerda'),
('Peñaflor'),('Peñalolén'),('Pirque'),('Providencia'),('Pudahuel'),('Puente Alto'),('Quilicura'),('Quinta Normal'),
('Recoleta'),('Renca'),('San Bernardo'),('San Joaquín'),('San José de Maipo'),('San Miguel'),('San Pedro'),('San Ramón'),
('Santiago'),('Talagante'),('Tiltil'),('Vitacura');

CREATE TABLE usuario(
    id_usuario      INT AUTO_INCREMENT PRIMARY KEY,
    correo          VARCHAR(200) NOT NULL UNIQUE,
    hash_contra     CHAR(60) NOT NULL,                  
    rol             ENUM('voluntario','organizacion','admin') NOT NULL,
    activo          BOOLEAN NOT NULL DEFAULT TRUE,
    intentos_fail   TINYINT NOT NULL DEFAULT 0,
    bloqueado       DATETIME NULL,                      -- bloqueada HASTA esta hora (15 min tras 5 intentos, CP-06)
    fecha_creacion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE voluntariado(
    id_voluntario       INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario          INT NOT NULL UNIQUE,
    rut                 VARCHAR(12) NOT NULL UNIQUE,
    nombres             VARCHAR(100) NOT NULL,
    apellido_paterno    VARCHAR(100) NOT NULL,
    apellido_materno    VARCHAR(100) NOT NULL,
    fecha_nacimiento    DATE NOT NULL,
    telefono            VARCHAR(15) NOT NULL,
    id_comuna           INT NOT NULL,
    dias_disponibles    SET('lunes','martes','miercoles','jueves','viernes','sabado','domingo') NOT NULL,
    puede_trasladarse   BOOLEAN NOT NULL DEFAULT FALSE,
    contacto_emergencia VARCHAR(100) NOT NULL,
    telefono_emergencia VARCHAR(15) NOT NULL,
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario),
    FOREIGN KEY (id_comuna) REFERENCES comuna(id_comuna)
);

CREATE TABLE ficha_medica(
    id_ficha_medica     INT AUTO_INCREMENT PRIMARY KEY,
    id_voluntario       INT NOT NULL UNIQUE,            
    alergias            VARCHAR(255) NULL,
    enfermedades        VARCHAR(255) NULL,
    medicamentos        VARCHAR(255) NULL,
    grupo_sanguineo     ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NULL,
    limitaciones        SET('humo','altura','esfuerzo_fisico','de_pie_prolongado') NULL,
    FOREIGN KEY (id_voluntario) REFERENCES voluntariado(id_voluntario) ON DELETE CASCADE
);

CREATE TABLE habilidad(
    id_habilidad            INT AUTO_INCREMENT PRIMARY KEY,
    nombre                  VARCHAR(100) NOT NULL UNIQUE,
    descripcion             VARCHAR(255) NOT NULL,
    categoria               ENUM('salud','logistica','tecnica','social','otra') NOT NULL,
    requiere_certificacion  BOOLEAN NOT NULL DEFAULT FALSE,
    activa                  BOOLEAN NOT NULL DEFAULT TRUE
);

INSERT INTO habilidad(nombre, descripcion, categoria, requiere_certificacion) VALUES
-- salud
('Primeros auxilios',            'Atención básica de heridas, quemaduras leves y signos vitales',     'salud',     TRUE),
('Enfermería o paramédico',      'Formación en salud para triage y atención en puestos médicos',      'salud',     TRUE),
('Apoyo psicológico',            'Contención emocional a personas afectadas',                         'salud',     TRUE),
-- logística
('Logística',                    'Orden, carga, clasificación y reparto de insumos',                  'logistica', FALSE),
('Centro de acopio',             'Recepción y registro de donaciones',                                'logistica', FALSE),
('Conducción',                   'Manejo de vehículo particular con licencia clase B vigente',        'logistica', TRUE),
('Conducción profesional',       'Manejo de camión o transporte con licencia profesional (clase A)',  'logistica', TRUE),
('Cocina',                       'Preparación de alimentos para albergues y ollas comunes',           'logistica', FALSE),
-- tecnica y terreno
('Esfuerzo físico',              'Carga de más de 20 kg y trabajo prolongado de pie',                 'tecnica',   FALSE),
('Construcción',                 'Reparaciones básicas de viviendas',                                 'tecnica',   FALSE),
('Remoción de escombros',        'Limpieza y despeje de escombros con equipo de protección',          'tecnica',   FALSE),
('Apoyo en incendios',           'Apoyo a brigadas en cortafuegos y control de focos menores',        'tecnica',   TRUE),
('Comunicaciones por radio',     'Uso de radio VHF y coordinación de mensajes',                       'tecnica',   FALSE),
-- social
('Atención de público',          'Registro, orientación e información a personas afectadas',          'social',    FALSE),
('Cuidado de niños',             'Acompañamiento de menores en albergues',                            'social',    TRUE),
('Cuidado de adultos mayores',   'Acompañamiento y asistencia a adultos mayores',                     'social',    FALSE),
('Cuidado de animales',          'Rescate, alimentación y resguardo de mascotas',                     'social',    FALSE),
('Traducción o lengua de señas', 'Comunicación con personas que hablan otro idioma o son sordas',     'social',    FALSE),
-- otra
('Otro',                         'Habilidad no incluida en la lista',                                 'otra',      FALSE);

CREATE TABLE voluntario_habilidad(
    id_voluntario   INT NOT NULL,
    id_habilidad    INT NOT NULL,
    PRIMARY KEY (id_voluntario, id_habilidad),
    FOREIGN KEY (id_voluntario) REFERENCES voluntariado(id_voluntario) ON DELETE CASCADE,
    FOREIGN KEY (id_habilidad) REFERENCES habilidad(id_habilidad)
);
-- organizacion como entidad
CREATE TABLE organizacion(
    id_organizacion     INT AUTO_INCREMENT PRIMARY KEY,
    rut                 VARCHAR(12) NOT NULL UNIQUE,
    nombre              VARCHAR(100) NOT NULL,
    nombre_fantasia     VARCHAR(100) NULL,                  -- nombre ficticio o de fantasía
    descripcion         TEXT NULL,
    telefono            VARCHAR(15) NOT NULL,
    id_comuna           INT NOT NULL,
    direccion           VARCHAR(200) NULL,
    razon_social        VARCHAR(150) NOT NULL,
    tipo                ENUM('ONG','Fundación','Corporación','Asociación','Cooperativa',
                             'Municipalidad','Junta de vecinos','Organización') NOT NULL,
    estado_verificado   ENUM('pendiente','verificado','rechazado') NOT NULL DEFAULT 'pendiente',
    fecha_verificacion  DATETIME NULL,
    FOREIGN KEY (id_comuna) REFERENCES comuna(id_comuna)
);

CREATE TABLE tipo_cargo(
    id_tipo_cargo               INT AUTO_INCREMENT PRIMARY KEY,
    nombre                      VARCHAR(100) NOT NULL UNIQUE,
    puede_publicar              BOOLEAN NOT NULL DEFAULT FALSE,   -- crear emergencias (solo el Jefe)
    puede_gestionar             BOOLEAN NOT NULL DEFAULT FALSE,   -- revisar emergencias, aceptar o rechazar voluntarios
    puede_administrar_equipo    BOOLEAN NOT NULL DEFAULT FALSE
);

INSERT INTO tipo_cargo(nombre, puede_publicar, puede_gestionar, puede_administrar_equipo) VALUES
('Jefe',        TRUE,  TRUE,  TRUE),
('Administrador', FALSE, TRUE,  FALSE),
('Trabajador',  FALSE, FALSE, FALSE);

CREATE TABLE trabajador_organizacion(
    id_trabajador_organizacion  INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario                  INT NOT NULL UNIQUE,    -- la info en usuario
    id_organizacion             INT NOT NULL,
    id_tipo_cargo               INT NOT NULL,
    rut                         VARCHAR(12) NOT NULL UNIQUE,
    nombres                     VARCHAR(100) NOT NULL,
    apellido_paterno            VARCHAR(100) NOT NULL,
    apellido_materno            VARCHAR(100) NOT NULL,
    telefono                    VARCHAR(15) NOT NULL,
    activo                      BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario),
    FOREIGN KEY (id_organizacion) REFERENCES organizacion(id_organizacion),
    FOREIGN KEY (id_tipo_cargo) REFERENCES tipo_cargo(id_tipo_cargo)
);

-- Habilidades de los trabajadores (las asigna el Jefe al crear su cuenta)
CREATE TABLE trabajador_habilidad(
    id_trabajador_organizacion  INT NOT NULL,
    id_habilidad                INT NOT NULL,
    PRIMARY KEY (id_trabajador_organizacion, id_habilidad),
    FOREIGN KEY (id_trabajador_organizacion) REFERENCES trabajador_organizacion(id_trabajador_organizacion) ON DELETE CASCADE,
    FOREIGN KEY (id_habilidad) REFERENCES habilidad(id_habilidad)
);

CREATE TABLE clasificacion_emergencia(
    id_clasificacion_emergencia INT AUTO_INCREMENT PRIMARY KEY,
    nombre                      VARCHAR(100) NOT NULL UNIQUE,
    icono                       VARCHAR(50) NOT NULL DEFAULT 'emergency'   -- para los emojis
);

INSERT INTO clasificacion_emergencia(nombre, icono) VALUES
('Incendio forestal',     'local_fire_department'),
('Incendio urbano',       'fire_truck'),
('Inundación o aluvión',  'flood'),
('Terremoto',             'earthquake'),
('Temporal',              'thunderstorm'),
('Rescate',               'emergency'),
('Emergencia química',    'science'),
('Otra',                  'warning');

CREATE TABLE emergencia(
    id_emergencia               INT AUTO_INCREMENT PRIMARY KEY,
    id_organizacion             INT NOT NULL,
    id_encargado                INT NOT NULL,           -- a cargo de la emergencia: la revisa y la publica (el filtro)
    id_creador                  INT NULL,               -- el Jefe que la creó
    titulo                      VARCHAR(100) NOT NULL,
    id_clasificacion_emergencia INT NOT NULL,
    gravedad                    ENUM('baja','media','alta','critica') NOT NULL,
    id_comuna                   INT NOT NULL,
    punto_encuentro             VARCHAR(200) NOT NULL,
    referencia_acceso           VARCHAR(200) NULL,
    fecha_inicio                DATETIME NOT NULL,
    fecha_termino               DATETIME NOT NULL,
    descripcion                 VARCHAR(500) NOT NULL,
    id_formulario               VARCHAR(24) NULL,       -- _id para mongodb
    estado                      ENUM('borrador','revision','activa','cerrada') NOT NULL DEFAULT 'borrador',
    observacion_revision        VARCHAR(300) NULL,      -- comentario del encargado si la devuelve
    fecha_publicacion           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (fecha_termino > fecha_inicio),
    FOREIGN KEY (id_organizacion) REFERENCES organizacion(id_organizacion),
    FOREIGN KEY (id_encargado) REFERENCES trabajador_organizacion(id_trabajador_organizacion),
    FOREIGN KEY (id_creador) REFERENCES trabajador_organizacion(id_trabajador_organizacion),
    FOREIGN KEY (id_clasificacion_emergencia) REFERENCES clasificacion_emergencia(id_clasificacion_emergencia),
    FOREIGN KEY (id_comuna) REFERENCES comuna(id_comuna)
);

CREATE TABLE tarea(
    id_tarea                INT AUTO_INCREMENT PRIMARY KEY,
    id_emergencia           INT NOT NULL,
    titulo                  VARCHAR(100) NOT NULL,
    descripcion             VARCHAR(500) NOT NULL,
    cupos_requeridos        INT NOT NULL,
    horario_inicio          DATETIME NOT NULL,
    horario_termino         DATETIME NOT NULL,
    id_habilidad            INT NOT NULL,               -- habilidad requerida
    requisito_obligatorio   BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE: la habilida obligatoria
    instrucciones           VARCHAR(500) NOT NULL,      
    CHECK (cupos_requeridos > 0),
    CHECK (horario_termino > horario_inicio),
    FOREIGN KEY (id_emergencia) REFERENCES emergencia(id_emergencia) ON DELETE CASCADE,
    FOREIGN KEY (id_habilidad) REFERENCES habilidad(id_habilidad)
);

CREATE TABLE postulacion(
    id_postulacion      INT AUTO_INCREMENT PRIMARY KEY,
    id_voluntario       INT NOT NULL,
    id_tarea            INT NOT NULL,
    estado              ENUM('pendiente','aceptada','rechazada','cancelada','retirada') NOT NULL DEFAULT 'pendiente',
    motivo_rechazo      VARCHAR(200) NULL,
    revisada_por        INT NULL,                       -- historial del trabajador que reviso
    fecha_postulacion   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_respuesta        VARCHAR(24) NULL,               -- la solicitud del voluntario en mongo
    UNIQUE (id_voluntario, id_tarea),                   -- para no postular varias veces
    FOREIGN KEY (id_voluntario) REFERENCES voluntariado(id_voluntario),
    FOREIGN KEY (id_tarea) REFERENCES tarea(id_tarea),
    FOREIGN KEY (revisada_por) REFERENCES trabajador_organizacion(id_trabajador_organizacion)
);

CREATE TABLE asistencia(
    id_asistencia   INT AUTO_INCREMENT PRIMARY KEY,
    id_postulacion  INT NOT NULL UNIQUE,                -- cada postulacion tiene una asistencia
    hora_ingreso    DATETIME NOT NULL,
    hora_salida     DATETIME NULL,
    horas           DECIMAL(5,2) NULL,
    observaciones   VARCHAR(500) NULL,
    CHECK (hora_salida IS NULL OR hora_salida > hora_ingreso),
    FOREIGN KEY (id_postulacion) REFERENCES postulacion(id_postulacion)
);

-- Advertencias por llegar tarde (más de 15 minutos). A la tercera se retira y bloquea al voluntario
CREATE TABLE advertencia(
    id_advertencia  INT AUTO_INCREMENT PRIMARY KEY,
    id_voluntario   INT NOT NULL,
    id_organizacion INT NOT NULL,
    id_postulacion  INT NULL,
    minutos_atraso  INT NOT NULL,
    fecha           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (id_voluntario) REFERENCES voluntariado(id_voluntario),
    FOREIGN KEY (id_organizacion) REFERENCES organizacion(id_organizacion),
    FOREIGN KEY (id_postulacion) REFERENCES postulacion(id_postulacion)
);

-- Voluntarios que ya no pueden postular a las emergencias de una organización
CREATE TABLE voluntario_bloqueado(
    id_voluntario   INT NOT NULL,
    id_organizacion INT NOT NULL,
    motivo          VARCHAR(200) NOT NULL,
    fecha           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id_voluntario, id_organizacion),
    FOREIGN KEY (id_voluntario) REFERENCES voluntariado(id_voluntario),
    FOREIGN KEY (id_organizacion) REFERENCES organizacion(id_organizacion)
);

-- Notificaciones dentro de la página (la campana de arriba)
CREATE TABLE notificacion(
    id_notificacion INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario      INT NOT NULL,
    titulo          VARCHAR(120) NOT NULL,
    mensaje         VARCHAR(300) NOT NULL,
    enlace          VARCHAR(200) NULL,
    leida           BOOLEAN NOT NULL DEFAULT FALSE,
    fecha           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX (id_usuario, leida),
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario) ON DELETE CASCADE
);

-- Sesiones de la página (las usa el servidor, no se llenan a mano)
CREATE TABLE sesion(
    id_sesion   VARCHAR(128) PRIMARY KEY,
    datos       TEXT NOT NULL,
    expira      DATETIME NOT NULL,
    INDEX (expira)
);

-- Usuarios (12345678)
INSERT INTO usuario(id_usuario, correo, hash_contra, rol) VALUES
(1, 'admin@voluntariosenaccion.cl', '$2b$10$fh2h8uNCPlFWGNj5fHiPf.VvkV0u42d..8bTFmPNpHlPf04fAT5sq', 'admin'),
(2, 'camila.valenzuela@correo.cl', '$2b$10$U4cUCYn8.zN1Rx/7/jW2BOjd/NdYOPgIeg2zXliq5MBTGT3QjEzyW', 'voluntario'),
(3, 'diego.munoz@correo.cl', '$2b$10$9JAxpgwgK.sOr5n1mPxDge.aSevnafPTHp9cBnxhm9T5PFPqlRxG6', 'voluntario'),
(4, 'valentina.soto@correo.cl', '$2b$10$bHFAzc/Wx8A.eOHMRB8CiONwT.kSd61mXhsD1aLAo2hxoI9noKrqy', 'voluntario'),
(5, 'matias.rojas@correo.cl', '$2b$10$f2Vg6fL.4B/8jqzRR3s.Ge0pkpqXexeWQQjWPF7GkjaMPQGZMzvUa', 'voluntario'),
(6, 'fernanda.perez@correo.cl', '$2b$10$Lmmy4A20Do5h43BOcKMig.9C4HiNPAvPF6oo9To2oiA3Fw/MirgKi', 'voluntario'),
(7, 'contacto@ayudamaipo.cl', '$2b$10$hgRdxMu2iV69X0lRrBaDqeY/gt9o4Q5ERtOAFfkAOwUtPxRJD5m2O', 'organizacion'),
(8, 'coordinacion@ayudamaipo.cl', '$2b$10$823r5bYQeB2OTyXfA0nojuZ2OA1x9541EB8EJ6KtuyhYzW05BdCue', 'organizacion'),
(9, 'terreno@ayudamaipo.cl', '$2b$10$SVR7iyBnwFOfWnuQuFtcXeTdrYd2cpRK0ThwuZ93cb8zpbPcMix56', 'organizacion'),
(10, 'jjvv.losaromos@correo.cl', '$2b$10$fKjPb4Mo4xKUdrbjrDoEZukdom2jm2J/WFoNRS9NOCvgdKfvEVhOK', 'organizacion'),
(11, 'contacto@manosunidassur.cl', '$2b$10$2K9txK6FIoreZwNnHUViN.9NsokIFUOAKM7xleuQKWVLPXVA09uIW', 'organizacion');

INSERT INTO voluntariado(id_voluntario, id_usuario, rut, nombres, apellido_paterno, apellido_materno, fecha_nacimiento,
    telefono, id_comuna, dias_disponibles, puede_trasladarse, contacto_emergencia, telefono_emergencia) VALUES
(1, 2, '19876543-2', 'Camila', 'Valenzuela', 'Rojas', '1998-04-12', '+56912345678', (SELECT id_comuna FROM comuna WHERE nombre = 'Maipú'), 'viernes,sabado,domingo', TRUE, 'María Rojas (madre)', '+56987654321'),
(2, 3, '20123456-7', 'Diego', 'Muñoz', 'Soto', '2000-09-03', '+56911112222', (SELECT id_comuna FROM comuna WHERE nombre = 'Puente Alto'), 'sabado,domingo', TRUE, 'Pedro Muñoz (padre)', '+56933334444'),
(3, 4, '18765432-1', 'Valentina', 'Soto', 'Lagos', '1995-01-22', '+56955556666', (SELECT id_comuna FROM comuna WHERE nombre = 'La Florida'), 'lunes,miercoles,sabado', FALSE, 'Andrés Lagos (pareja)', '+56977778888'),
(4, 5, '21234567-8', 'Matías', 'Rojas', 'Fuentes', '2002-06-15', '+56922223333', (SELECT id_comuna FROM comuna WHERE nombre = 'Pirque'), 'jueves,viernes,sabado,domingo', TRUE, 'Carla Fuentes (madre)', '+56944445555'),
(5, 6, '17654321-0', 'Fernanda', 'Pérez', 'Araya', '1992-11-30', '+56966667777', (SELECT id_comuna FROM comuna WHERE nombre = 'Ñuñoa'), 'martes,sabado', FALSE, 'Jorge Pérez (hermano)', '+56988889999');

INSERT INTO ficha_medica(id_voluntario, alergias, enfermedades, medicamentos, grupo_sanguineo, limitaciones) VALUES
(1, 'Penicilina', NULL, NULL, 'O+', NULL),
(2, NULL, NULL, NULL, 'A+', NULL),
(3, 'Ninguna', 'Asma leve', 'Salbutamol', 'B+', 'humo');

INSERT INTO voluntario_habilidad(id_voluntario, id_habilidad) VALUES
(1, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Primeros auxilios')),
(1, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística')),
(1, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Atención de público')),
(2, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Esfuerzo físico')),
(2, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Remoción de escombros')),
(2, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Conducción')),
(3, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Enfermería o paramédico')),
(3, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Primeros auxilios')),
(3, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo psicológico')),
(4, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo en incendios')),
(4, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Esfuerzo físico')),
(4, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Comunicaciones por radio')),
(5, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cocina')),
(5, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Centro de acopio')),
(5, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de adultos mayores'));

INSERT INTO organizacion(id_organizacion, rut, nombre, descripcion, telefono, id_comuna, direccion, razon_social,
    tipo, estado_verificado, fecha_verificacion) VALUES
(1, '65123456-7', 'Fundación Ayuda Maipo (demo)', 'Fundación de ejemplo que coordina voluntarios ante incendios y temporales en la Provincia Cordillera.', '+56223456789', (SELECT id_comuna FROM comuna WHERE nombre = 'Puente Alto'), 'Av. Concha y Toro 1234', 'Fundación Ayuda Cordillera Maipo', 'Fundación', 'verificado', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 30 DAY), INTERVAL 600 MINUTE)),
(2, '65234567-8', 'Junta de Vecinos Villa Los Aromos (demo)', 'Junta de vecinos de ejemplo que organiza ollas comunes y apoyo a adultos mayores.', '+56227654321', (SELECT id_comuna FROM comuna WHERE nombre = 'La Florida'), 'Pasaje Los Aromos 455', 'Junta de Vecinos N°12 Villa Los Aromos', 'Junta de vecinos', 'verificado', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 30 DAY), INTERVAL 600 MINUTE)),
(3, '65345678-9', 'ONG Manos Unidas Sur (demo)', 'ONG de ejemplo con verificación PENDIENTE: sus emergencias no se muestran hasta ser verificada.', '+56228887777', (SELECT id_comuna FROM comuna WHERE nombre = 'San Bernardo'), 'Calle Eyzaguirre 890', 'ONG Manos Unidas Sur', 'ONG', 'pendiente', NULL);

INSERT INTO trabajador_organizacion(id_trabajador_organizacion, id_usuario, id_organizacion, id_tipo_cargo, rut,
    nombres, apellido_paterno, apellido_materno, telefono) VALUES
(1, 7, 1, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), '15111222-3', 'Daniela', 'Morales', 'González', '+56991234567'),
(2, 8, 1, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Administrador'), '16222333-4', 'Tomás', 'Herrera', 'Vidal', '+56992345678'),
(3, 9, 1, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Trabajador'), '17333444-5', 'Ignacio', 'Pérez', 'Lillo', '+56993456789'),
(4, 10, 2, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), '12444555-6', 'Rosa', 'Castillo', 'Mena', '+56994567890'),
(5, 11, 3, (SELECT id_tipo_cargo FROM tipo_cargo WHERE nombre = 'Jefe'), '13555666-7', 'Luis', 'Carrasco', 'Ortiz', '+56995678901');

INSERT INTO emergencia(id_emergencia, id_organizacion, id_encargado, titulo, id_clasificacion_emergencia, gravedad,
    id_comuna, punto_encuentro, referencia_acceso, fecha_inicio, fecha_termino, descripcion, estado, fecha_publicacion) VALUES
(1, 1, 1, 'Incendio forestal en quebrada de Pirque', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Incendio forestal'), 'critica',
    (SELECT id_comuna FROM comuna WHERE nombre = 'Pirque'), 'Escuela El Principal, Camino El Principal 2100', 'Entrar por Av. Ramón Subercaseaux; estacionar en la cancha', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 1 DAY), INTERVAL 480 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 5 DAY), INTERVAL 1200 MINUTE),
    'Incendio forestal activo en la quebrada sector El Principal. Bomberos y CONAF trabajan en el combate directo; se necesitan voluntarios para apoyo en cortafuegos, primeros auxilios y reparto de agua a las familias evacuadas.', 'activa', DATE_SUB(NOW(), INTERVAL 30 HOUR)),
(2, 1, 2, 'Anegamientos por temporal en Puente Alto', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Temporal'), 'media',
    (SELECT id_comuna FROM comuna WHERE nombre = 'Puente Alto'), 'Sede social Villa Las Rosas, Pasaje Las Rosas 321', 'Frente a la plaza de la villa', DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 540 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 4 DAY), INTERVAL 1140 MINUTE),
    'Las lluvias dejaron viviendas anegadas en la Villa Las Rosas. Se requiere apoyo para limpiar viviendas y atender a las familias en el albergue.', 'activa', DATE_SUB(NOW(), INTERVAL 6 HOUR)),
(3, 2, 4, 'Olla común por corte de agua prolongado', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Otra'), 'baja',
    (SELECT id_comuna FROM comuna WHERE nombre = 'La Florida'), 'Sede Junta de Vecinos Villa Los Aromos, Pasaje Los Aromos 455', NULL, DATE_ADD(CURDATE(), INTERVAL 660 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 3 DAY), INTERVAL 960 MINUTE),
    'Corte de agua de varios días en la villa. La junta organiza una olla común y reparto de almuerzos a adultos mayores que no pueden salir de su casa.', 'activa', DATE_SUB(NOW(), INTERVAL 20 HOUR)),
(4, 1, 3, 'Incendio urbano en población de Maipú', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Incendio urbano'), 'alta',
    (SELECT id_comuna FROM comuna WHERE nombre = 'Maipú'), 'Plaza de Maipú, frente a la municipalidad', NULL, DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 20 DAY), INTERVAL 480 MINUTE), DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 17 DAY), INTERVAL 1200 MINUTE),
    'Incendio que afectó 12 viviendas. Se apoyó en la remoción de escombros y el acopio de donaciones.', 'cerrada', DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 20 DAY), INTERVAL 540 MINUTE)),
(5, 1, 2, 'Búsqueda de mascotas tras incendio (borrador)', (SELECT id_clasificacion_emergencia FROM clasificacion_emergencia WHERE nombre = 'Rescate'), 'media',
    (SELECT id_comuna FROM comuna WHERE nombre = 'Pirque'), 'Por definir', NULL, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 2 DAY), INTERVAL 540 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 6 DAY), INTERVAL 1080 MINUTE),
    'Borrador: aún no se publica. Solo lo ve el equipo de la fundación.', 'borrador', NOW());

INSERT INTO tarea(id_tarea, id_emergencia, titulo, descripcion, cupos_requeridos, horario_inicio, horario_termino,
    id_habilidad, requisito_obligatorio, instrucciones) VALUES
(1, 1, 'Apoyo en cortafuegos',
    'Apoyo a la brigada en la limpieza de franjas cortafuego y control de focos menores, siempre bajo supervisión.',
    6, DATE_ADD(CURDATE(), INTERVAL 480 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 3 DAY), INTERVAL 1080 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Apoyo en incendios'), TRUE,
    'Requisito: mayor de 18 años y zapatos de seguridad.
Presentarse en el punto de encuentro 15 minutos antes.
Retirar equipo de protección personal.
Seguir las órdenes del jefe de cuadrilla en todo momento.'),
(2, 1, 'Puesto de primeros auxilios',
    'Atención básica de heridas leves, hidratación y control de signos vitales en la carpa de resguardo.',
    3, DATE_ADD(CURDATE(), INTERVAL 480 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 4 DAY), INTERVAL 1200 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Primeros auxilios'), TRUE,
    'Requisito: curso de primeros auxilios vigente.
Registrar a cada persona atendida en la planilla.
Derivar al SAMU (131) cualquier caso grave.'),
(3, 1, 'Centro de acopio y reparto de agua',
    'Recepción, orden y reparto de agua, alimentos e insumos a las familias evacuadas.',
    8, DATE_ADD(CURDATE(), INTERVAL 540 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 5 DAY), INTERVAL 1140 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística'), FALSE,
    'Registrar cada donación recibida.
Repartir según la lista de familias del albergue.'),
(4, 2, 'Limpieza de viviendas anegadas',
    'Retiro de barro, muebles dañados y escombros de las viviendas afectadas.',
    10, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 540 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 1020 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Remoción de escombros'), TRUE,
    'Usar botas de agua y guantes en todo momento.
No entrar a viviendas con daño estructural.'),
(5, 2, 'Atención de familias en albergue',
    'Registro de familias, entrega de información y acompañamiento de niños en el albergue.',
    4, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 600 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 1200 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Atención de público'), FALSE,
    'Registrar a cada familia que llega.
Nunca dejar a un niño sin un adulto responsable.'),
(6, 3, 'Cocina para olla común',
    'Preparación de almuerzos para 120 personas.',
    5, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 600 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 900 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cocina'), FALSE,
    'Usar cofia y delantal.
Lavarse las manos antes de empezar.'),
(7, 3, 'Reparto a adultos mayores',
    'Entrega de almuerzos casa por casa a adultos mayores de la villa.',
    3, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 720 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 1 DAY), INTERVAL 900 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de adultos mayores'), FALSE,
    'Deseable: vehículo propio.
Seguir la ruta entregada por la junta.'),
(8, 4, 'Remoción de escombros',
    'Retiro de escombros de viviendas siniestradas.',
    6, DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 19 DAY), INTERVAL 540 MINUTE), DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 19 DAY), INTERVAL 900 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Remoción de escombros'), FALSE,
    'Usar casco y guantes.'),
(9, 5, 'Rescate y resguardo de mascotas',
    'Búsqueda de mascotas perdidas.',
    4, DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 2 DAY), INTERVAL 540 MINUTE), DATE_ADD(DATE_ADD(CURDATE(), INTERVAL 2 DAY), INTERVAL 1020 MINUTE), (SELECT id_habilidad FROM habilidad WHERE nombre = 'Cuidado de animales'), FALSE,
    'Coordinar con el encargado.');

INSERT INTO postulacion(id_postulacion, id_voluntario, id_tarea, estado, revisada_por, motivo_rechazo, fecha_postulacion) VALUES
(1, 1, 2, 'aceptada', 1, NULL, DATE_SUB(NOW(), INTERVAL 20 HOUR)),
(2, 1, 4, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 3 HOUR)),
(3, 1, 6, 'rechazada', 4, 'Cupos de cocina completos', DATE_SUB(NOW(), INTERVAL 15 HOUR)),
(4, 1, 8, 'aceptada', 1, NULL, DATE_SUB(NOW(), INTERVAL 480 HOUR)),
(5, 2, 1, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(6, 2, 3, 'aceptada', 1, NULL, DATE_SUB(NOW(), INTERVAL 18 HOUR)),
(7, 3, 2, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(8, 4, 1, 'aceptada', 1, NULL, DATE_SUB(NOW(), INTERVAL 22 HOUR)),
(9, 4, 4, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 4 HOUR)),
(10, 5, 3, 'pendiente', NULL, NULL, DATE_SUB(NOW(), INTERVAL 5 HOUR)),
(11, 5, 8, 'aceptada', 1, NULL, DATE_SUB(NOW(), INTERVAL 480 HOUR)),
(12, 5, 6, 'aceptada', 4, NULL, DATE_SUB(NOW(), INTERVAL 12 HOUR));

INSERT INTO asistencia(id_postulacion, hora_ingreso, hora_salida, horas, observaciones) VALUES
(4,  DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 19 DAY), INTERVAL 540 MINUTE), DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 19 DAY), INTERVAL 840 MINUTE), 5.00, 'Remoción de escombros en 3 viviendas'),
(11, DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 19 DAY), INTERVAL 540 MINUTE), DATE_ADD(DATE_SUB(CURDATE(), INTERVAL 19 DAY), INTERVAL 780 MINUTE), 4.00, NULL),
(8,  DATE_SUB(NOW(), INTERVAL 2 HOUR), NULL, NULL, NULL);

-- ---------- Ajustes para la demo ----------
-- Nombre ficticio de las organizaciones
UPDATE organizacion SET nombre_fantasia = 'Ayuda Maipo' WHERE id_organizacion = 1;
UPDATE organizacion SET nombre_fantasia = 'Villa Los Aromos' WHERE id_organizacion = 2;
UPDATE organizacion SET nombre_fantasia = 'Manos Unidas' WHERE id_organizacion = 3;

-- El Jefe crea las emergencias; el encargado (Administrador) las revisa
UPDATE emergencia SET id_creador = 1 WHERE id_organizacion = 1;
UPDATE emergencia SET id_creador = 4 WHERE id_organizacion = 2;
UPDATE emergencia SET id_encargado = 2 WHERE id_emergencia IN (1, 4);
UPDATE emergencia SET estado = 'revision', titulo = 'Búsqueda de mascotas tras incendio'
 WHERE id_emergencia = 5;

-- Horarios pensados para probar llegada a tiempo (Camila) y con atraso (Diego)
UPDATE tarea SET horario_inicio = DATE_ADD(NOW(), INTERVAL 30 MINUTE) WHERE id_tarea = 2;
UPDATE tarea SET horario_inicio = DATE_SUB(NOW(), INTERVAL 2 HOUR) WHERE id_tarea = 3;

-- Habilidades del equipo
INSERT INTO trabajador_habilidad(id_trabajador_organizacion, id_habilidad) VALUES
(1, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Logística')),
(2, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Primeros auxilios')),
(2, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Comunicaciones por radio')),
(3, (SELECT id_habilidad FROM habilidad WHERE nombre = 'Esfuerzo físico'));

-- Diego ya tiene 2 advertencias en la Fundación: si vuelve a llegar tarde, queda retirado y bloqueado
INSERT INTO advertencia(id_voluntario, id_organizacion, id_postulacion, minutos_atraso, fecha) VALUES
(2, 1, NULL, 25, DATE_SUB(NOW(), INTERVAL 10 DAY)),
(2, 1, NULL, 40, DATE_SUB(NOW(), INTERVAL 5 DAY));

-- Algunas notificaciones de ejemplo
INSERT INTO notificacion(id_usuario, titulo, mensaje, enlace, leida, fecha) VALUES
(8, 'Emergencia por revisar', 'Daniela Morales te asignó la emergencia "Búsqueda de mascotas tras incendio". Revísala para publicarla.', 'PanelOrganizacion.html', FALSE, DATE_SUB(NOW(), INTERVAL 1 HOUR)),
(8, 'Llegada de voluntario', 'Matías Rojas marcó su llegada a "Apoyo en cortafuegos".', 'GestionEmergencia.html?id=1', FALSE, DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(3, 'Advertencia por atraso (2 de 3)', 'Llegaste 40 minutos tarde a tu turno con Fundación Ayuda Maipo. A la tercera advertencia serás retirado de sus emergencias.', 'EmergenciasVoluntariado.html', TRUE, DATE_SUB(NOW(), INTERVAL 5 DAY)),
(2, 'Postulación aceptada', 'Fundación Ayuda Maipo te aceptó en "Puesto de primeros auxilios".', 'EmergenciasVoluntariado.html', FALSE, DATE_SUB(NOW(), INTERVAL 20 HOUR));

-- Usuario con permisos limitados para la página (opcional, recomendado).
-- Quitar los -- de estas líneas, cambiar la contraseña y ponerla en el .env
-- CREATE USER IF NOT EXISTS 'va_app'@'localhost' IDENTIFIED BY 'CambiarEstaContrasena';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON voluntariosEnAccion.* TO 'va_app'@'localhost';
-- FLUSH PRIVILEGES;
