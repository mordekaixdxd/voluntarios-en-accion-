--Codigo  numero 10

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

-- Única cuenta inicial: el administrador de la página (verifica las organizaciones).
-- Contraseña inicial: 12345678 (cámbiala). Todo lo demás se crea desde la página.
INSERT INTO usuario(id_usuario, correo, hash_contra, rol) VALUES
(1, 'admin@voluntariosenaccion.cl', '$2b$10$fh2h8uNCPlFWGNj5fHiPf.VvkV0u42d..8bTFmPNpHlPf04fAT5sq', 'admin');

-- Datos de prueba (opcional): ejecutar database/datos_prueba.sql después de este archivo.

-- Usuario con permisos limitados para la página (opcional, recomendado).
-- Quitar los -- de estas líneas, cambiar la contraseña y ponerla en el .env
-- CREATE USER IF NOT EXISTS 'va_app'@'localhost' IDENTIFIED BY 'CambiarEstaContrasena';
-- GRANT SELECT, INSERT, UPDATE, DELETE ON voluntariosEnAccion.* TO 'va_app'@'localhost';
-- FLUSH PRIVILEGES;
