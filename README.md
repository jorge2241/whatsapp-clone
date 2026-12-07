 WhatsApp Clone – Aplicación de mensajería

📝 Descripción del proyecto

WhatsApp Clone es una aplicación web de mensajería desarrollada con React y Firebase, como proyecto académico para la Universidad Tecnológica Nacional (UTN).

El objetivo del proyecto es desarrollar una aplicación que permita a distintos usuarios registrarse, iniciar sesión y establecer conversaciones mediante una interfaz inspirada en WhatsApp.

La aplicación permite intercambiar mensajes en tiempo real, administrar conversaciones y compartir imágenes.

🚀 Tecnologías utilizadas

- Frontend: React.js + Vite.
- Lenguaje: JavaScript (JSX).
- Estilos: CSS.
- Navegación: React Router DOM.
- Estado global: Context API + useReducer.
- Base de datos: Firebase Firestore.
- Autenticación: Firebase Authentication.
- Almacenamiento: Firebase Storage.
- Despliegue: GitHub Pages / Vercel.

🏗️ Arquitectura y organización del proyecto

En la etapa inicial se planteó una estructura de carpetas y componentes que permitiera distribuir las responsabilidades de la aplicación.

La idea fue separar la interfaz visual, la lógica de funcionamiento, el manejo de usuarios y la comunicación con Firebase.

Estructura conceptual inicial

whatsapp-clone/
│
├── src/
│   ├── components/
│   │   ├── Sidebar/
│   │   ├── Chat/
│   │   ├── Message/
│   │   └── Header/
│   │
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Home.jsx
│   │   └── NotFound.jsx
│   │
│   ├── context/
│   │   ├── AppContext.jsx
│   │   ├── AppReducer.jsx
│   │   └── Acciones.js
│   │
│   ├── routes/
│   │   └── AppRoutes.jsx
│   │
│   ├── servicios/
│   │   └── firebase.js
│   │
│   ├── layouts/
│   │   └── MainLayout.jsx
│   │
│   ├── App.jsx
│   └── main.jsx
│
└── package.json

Esta organización fue evolucionando durante el desarrollo. Algunos componentes y estructuras inicialmente planteados se utilizaron, mientras que otros fueron modificados, ampliados o reemplazados para mejorar la separación de responsabilidades.

🔥 Desarrollo del proyecto

Durante el desarrollo se trabajó principalmente en la integración de React con los servicios de Firebase.

Se utilizó inteligencia artificial como herramienta de asistencia para generar, revisar y mejorar componentes, además de resolver distintos problemas de programación.

Uno de los mayores desafíos fue conseguir que la base de datos funcionara correctamente.

Inicialmente se presentaron dificultades en la comunicación con Firestore, en los permisos de acceso y en la sincronización de los datos.

Mediante distintas pruebas y correcciones se consiguió establecer la comunicación entre los usuarios y la base de datos.

Posteriormente se incorporaron distintos usuarios para probar el funcionamiento de la aplicación y verificar el intercambio de mensajes.

💬 Implementación del primer mensaje

Uno de los problemas que más tiempo llevó resolver fue el envío del primer mensaje entre dos usuarios.

Se observó que, cuando un usuario iniciaba una conversación, el mensaje no siempre aparecía inmediatamente en ambas interfaces. En algunos casos era necesario salir y volver a ingresar al chat para visualizarlo.

Para resolver esta situación se desarrolló un hook personalizado denominado "usePrimerMensaje.js".

Su responsabilidad es verificar las condiciones necesarias para establecer la comunicación inicial entre dos usuarios:

- Identificar al usuario remitente (A).
- Identificar al usuario destinatario (B).
- Comprobar los permisos correspondientes.
- Verificar si ya existe una conversación anterior.
- Establecer la comunicación inicial cuando corresponde.

Como parte de esta lógica se utiliza un identificador de control:

return {
  publicado: true,
  yaExistia: false,
  mensajeId: "primer-mensaje"
};

Este resultado permite distinguir una comunicación inicial ya establecida de una que todavía no se ha producido.

La implementación permitió organizar la lógica del primer mensaje y resolver los problemas que se presentaban durante la sincronización inicial.

🔄 Sincronización de datos

Se trabajó con los mecanismos de escucha en tiempo real de Firebase Firestore para mantener actualizadas las conversaciones y los mensajes.

Esto permite que los cambios realizados por un usuario puedan reflejarse en la interfaz del otro usuario sin necesidad de recargar la aplicación.

🖼️ Envío de imágenes

También se incorporó la posibilidad de compartir imágenes entre usuarios mediante Firebase Storage.

Se implementaron mecanismos para seleccionar imágenes, visualizar una vista previa y controlar el tamaño de los archivos antes de enviarlos.

🌐 Problemas encontrados durante el despliegue

Durante las pruebas de la aplicación publicada apareció otro inconveniente.

Cuando un usuario se encontraba dentro de una conversación y actualizaba el navegador, aparecía el error:

404 – Not Found

Esto ocurría porque la aplicación utiliza navegación mediante React Router y el servidor intentaba buscar una página física correspondiente a la ruta solicitada.

Sin embargo, al tratarse de una aplicación SPA (Single Page Application), las distintas rutas se administran desde un único archivo "index.html".

Solución implementada en Vercel

Se incorporó un archivo "vercel.json" con la siguiente configuración:

{
  "rewrites": [
    {
      "source": "/(.*)",
      "destination": "/"
    }
  ]
}

Esta configuración permite redirigir las solicitudes de las distintas rutas hacia la aplicación principal.

Solución implementada en GitHub Pages

Para GitHub Pages se utilizó GitHub Actions mediante un flujo de trabajo ubicado en:

".github/workflows/deploy.yml"

Dentro de este flujo se incorporó un paso específico:

- name: Configure SPA fallback
  run: cp dist/index.html dist/404.html

Este comando copia el contenido de "index.html" en "404.html".

De esta manera, cuando GitHub Pages recibe una solicitud de una ruta que no reconoce directamente, puede entregar la aplicación y permitir que React Router interprete la dirección solicitada.

Con esta solución se logró resolver el problema de actualización de páginas internas, como las conversaciones.

📚 Instalación local

Para ejecutar el proyecto en una computadora local:

1. Clonar el repositorio:

git clone URL_DEL_REPOSITORIO

2. Ingresar a la carpeta:

cd whatsapp-clone

3. Instalar las dependencias:

npm install

4. Configurar los servicios y credenciales de Firebase.

5. Ejecutar la aplicación:

npm run dev

🎓 Objetivo académico

Este proyecto permitió poner en práctica conocimientos de desarrollo frontend, programación con React, organización de componentes, manejo de estados, bases de datos en la nube y despliegue de aplicaciones web.

También permitió comprender que desarrollar una aplicación no consiste solamente en construir una interfaz visual, sino que implica resolver problemas de comunicación, sincronización, permisos, arquitectura y funcionamiento en entornos reales.

La utilización de inteligencia artificial fue un recurso complementario durante el proceso de aprendizaje, revisión y resolución de dificultades.

---

Proyecto académico – Universidad Tecnológica Nacional (UTN)

Aplicación desarrollada con fines educativos.