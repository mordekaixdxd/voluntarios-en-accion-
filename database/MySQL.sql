CREATE DATABASE IF NOT EXISTS voluntariosEnAccion
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_general_ci;
USE voluntariosEnAccion;

SET FOREIGN_KEY_CHECKS = 0; 
DROP TABLE IF EXISTS 
    usuario,
    organizacion,
    voluntario_habilidad,
    voluntario,
    tarea,
    aviso,
    campana,
    campana_habilidad,
    asistencia,
    postulacion,
    emergencia,
    documento_organizacion,
    voluntario_habilidad,
    habilidad,
    comuna;
SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE Comuna(
    id_comuna INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
)
CREATE TABLE Usuario(
    id_usuario      INT AUTO_INCREMENT PRIMARY KEY,
    correo          VARCHAR(200) NOT NULL UNIQUE,
    hash_contra     CHAR(190) NOT NULL, 
    rol             ENUM('voluntario','organizacion','admin') NOT NULL,
    activo          BOOLEAN NOT NULL DEFAULT TRUE, 
    intentos_fail   TINYINT NOT NULL DEFAULT 0,
    bloqueado       DATETIME NULL,      -- 3 min
    fecha_creacion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
)
CREATE TABLE Voluntariado(
    id_voluntario       INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario          INT NOT NULL,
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
)
CREATE TABLE Organizacion(
    id_organizacion     INT AUTO_INCREMENT PRIMARY KEY,
    rut                 VARCHAR(12) NOT NULL UNIQUE,
    nombre              VARCHAR(100) NOT NULL,
    descripcion         TEXT NOT NULL,
    telefono            VARCHAR(15) NOT NULL,
    id_comuna           INT NOT NULL,
    razon_social        VARCHAR(100) NOT NULL,
    tipo                ENUM('ONG','Fundación','Corporación','Asociación','Cooperativa','Organización') NOT NULL,
    estado_verificado   ENUM('pendiente','verificado','rechazado') NOT NULL DEFAULT 'pendiente',
    fecha_verificacion  DATETIME NULL,
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario),
    FOREIGN KEY (id_comuna) REFERENCES comuna(id_comuna)
)
CREATE TABLE Documento_organizacion(
    id_documento        INT AUTO_INCREMENT PRIMARY KEY,
    id_organizacion     INT NOT NULL,
    tipo_documento      ENUM('vigencia','celuda_representante','directorio','SII') NOT NULL,
    ruta_documento      VARCHAR(255) NOT NULL,
    FOREIGN KEY (id_organizacion) REFERENCES organizacion(id_organizacion)
)
CREATE TABLE Habilidad(
    id_habilidad        INT AUTO_INCREMENT PRIMARY KEY,
    nombre              VARCHAR(100) NOT NULL UNIQUE
)
CREATE TABLE Voluntario_habilidad(
    id_voluntario       INT NOT NULL,
    id_habilidad        INT NOT NULL,
    PRIMARY KEY (id_voluntario, id_habilidad),
    FOREIGN KEY (id_voluntario) REFERENCES voluntario(id_voluntario),
    FOREIGN KEY (id_habilidad) REFERENCES habilidad(id_habilidad)
)
CREATE TABLE Clasificacion_emergencia(
    id_clasificacion_emergencia     INT AUTO_INCREMENT PRIMARY KEY,
    tipo                          ENUM('Transito','Incendio','Rescate','Emergencias Fisioquimicas','Picadura')
    nombre                          VARCHAR(100) NOT NULL UNIQUE
)
CREATE TABLE Ficha_medica(
    id_ficha_medica        INT AUTO_INCREMENT PRIMARY KEY,
    id_voluntario          INT NOT NULL,
    alergias               VARCHAR(255) NOT NULL,
    enfermedades           VARCHAR(255) NOT NULL,
    medicamentos           VARCHAR(255) NOT NULL,
    grupo_sanguineo        ENUM('A+','A-','B+','B-','AB+','AB-','O+','O-') NOT NULL,
    FOREIGN KEY (id_voluntario) REFERENCES voluntario(id_voluntario)
)
CREATE TABLE Tipo_cargo(
    id_tipo_cargo        INT AUTO_INCREMENT PRIMARY KEY,
    nombre               VARCHAR(100) NOT NULL UNIQUE,
    puede_publicar       BOOLEAN NOT NULL DEFAULT FALSE,
    puede_gestionar    BOOLEAN NOT NULL DEFAULT FALSE,
    puede_administrar_equipo   BOOLEAN NOT NULL DEFAULT FALSE
)
CREATE TABLE Trabajador_organizacion(
    id_trabajador_organizacion     INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario                      INT NOT NULL,
    id_organizacion                 INT NOT NULL,
    id_tipo_cargo                    INT NOT NULL,
    rut                             VARCHAR(12) NOT NULL UNIQUE,
    nombres                         VARCHAR(100) NOT NULL,
    apellido_paterno                VARCHAR(100) NOT NULL,
    apellido_materno                VARCHAR(100) NOT NULL,
    correo                          VARCHAR(200) NOT NULL UNIQUE,
    telefono                        VARCHAR(15) NOT NULL,
    activo                         BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (id_organizacion) REFERENCES organizacion(id_organizacion),
    FOREIGN KEY (id_tipo_cargo) REFERENCES tipo_cargo(id_tipo_cargo)
    FOREIGN KEY (id_usuario) REFERENCES usuario(id_usuario)
)
CREATE TABLE Emergencia(
    id_emergencia                     INT AUTO_INCREMENT PRIMARY KEY,
    id_organizacion                INT NOT NULL,
    titulo                        VARCHAR(100) NOT NULL,
    id_clasificacion_emergencia     INT NOT NULL,
    gravedad                        ENUM('baja','media','alta') NOT NULL,
    id_comuna                    INT NOT NULL,
    punto_encuentro                 VARCHAR(200) NOT NULL,
    fecha_inicio                    DATETIME NOT NULL,
    fecha_termino                   DATETIME NOT NULL,
    descripcion                   VARCHAR(500) NOT NULL,
    experiencia_requerida         INT NOT NULL,  
    id_ficha_medica            INT NOT NULL,
    id_tipo_cargo                    INT NOT NULL,
    id_tarea                         INT NOT NULL,
    id_formulario                  INT NOT NULL,
    id_habilidad                    INT NOT NULL,
    estado                          ENUM('Activa','Cerrada','') NOT NULL DEFAULT 'pendiente',
)
CREATE TABLE Tarea(
    id_tarea                    INT AUTO_INCREMENT PRIMARY KEY,
    id_emergencia               INT NOT NULL,
    titulo                        VARCHAR(100) NOT NULL,
    descripcion                VARCHAR(500) NOT NULL,
    cupos_requeridos            INT NOT NULL,
    horario_inicio              DATETIME NOT NULL,
    horario_termino             DATETIME NOT NULL,
    requisito_obligatorio       BOOLEAN NOT NULL DEFAULT FALSE,
    id_habilidad                INT NOT NULL,
    instrucciones               VARCHAR(500) NOT NULL,
    FOREIGN KEY (id_emergencia) REFERENCES emergencia(id_emergencia),
    FOREIGN KEY (id_habilidad) REFERENCES habilidad(id_habilidad)
)