DESARROLLO  DEL  PROYECTO   


Se plantea generar un proyecto   denominado     "watsapp clone"

Para ello se realiza el planteamiento inicial de las estructuras
basicas,  que se piensan desarollar  en el proyecto. 
estas estructuras algunas se usan y otras quedaron planteadas para poder realizar mejoras.

* primero una distribucion de componentes
* un diagrama de flujo  conceptual  del proyecto
* y  una distribucion de roles de los componentes 
* se decide usar base de datos firebase :  firestore,  Storage,  Authentication
* se plantea en forma opcional si es posible subir imagenes,  pero no es una prioridad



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
│   ├── servicios
│   │   └── firebase.js
│   │
│   ├── layouts/
│   │   └── MainLayout.jsx
│   │
│   ├── App.jsx
│   └── main.jsx
│
└── package.json


DESARROLLO :  
durante  el  transcurso  del proyecto  se uso IA para poder hacer componentes 
tambien  se trabajo  muy  fuerte para lograr hacer funcionar la base de datos
que al principio no funcionaba,  y  de apoco con varias pruebas se logro hacer 
funcionar.
Luego se fue sumando usuarios a la base de datos para poder probar funcionamiento
Costo bastante que el primer mensaje funcionara, para ello se planteo un componente
llamado   "usePrimerMensaje.js"   que se encarga de realizar una comprobacion de permisos
y verificar si no se a iniciado una conversacion  anterior con un usuario A (remitente) y
 un usuario B (destinatario)   si  esto se comprueba se identifica ese "mensaje"  con 

  return {
              publicado: true,
              yaExistia: false,
              mensajeId: "primer-mensaje"
            };


es decir este id tiene un valor que permite claramente distinguir entre una conexion establecida y una
que todavia no ocurrio, esto se tuvo que realizar porque sino cuando el usuario A inciaba la conversacion
habia que salir y volver a entrar para que la base de datos sincronizara el primer mensaje.
Sino parecia que no funcionaba, pero lo que ocurria es que la base de datos no se sincronizaba.

Luego tambien ocurria  que estando en una pagina del chat, en el usuario Milagros   por ejemplo, uno recargaba la  pagina y aparecia un 
mensaje 404 No Found,   esto se debe a que en una ruta que no fuera login el servidor no encontraba la pagina 
index.html   y  tiraba ese error.  
para ello en vercel se creo un fichero llamado "vercel.json" 


{
     "rewrites": [
         {
           "source": "/(.*)",
           "destination": "/"   
         }   
     ]
   
}


que permite rescribir la ruta adonde se encuentra el index.html

en GitHub Pages se tuvo que usar Accion de GitHub para poder crear pasos 

y asi establecer un   ".github/workflows/deploy.yml"  un flujo de trabajo.

Este flujo de trabajo permite que se realice el depliegue de la pagina en una 

platafoma de internet como "CROME" "Edge"  etc.

tambien como en vercel  para solucionar la recarga de la pagina,  se agrego un paso 
que ayuda a las platformas a encontrar la ubicacion del index.html.

en realidad 


      - name: Configure SPA fallback
        run: cp dist/index.html dist/404.html


mas bien copia el contenido de index  en un fichero llamado 404 y de esta forma logra 
recargar la pagina.

