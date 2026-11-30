import { AppContext } from "../../context/AppContext";
import { useContext, useState, useEffect, useRef } from "react";

import {
  collection,
  addDoc,
  getDocs,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  doc,
  setDoc,
  getDoc,
} from "firebase/firestore";

import {
  ref,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";

import { db, storage } from "../../servicios/firebase";

import usePrimerMensaje from "../../hooks/usePrimerMensaje";

function Chat() {
  const { state, dispatch } = useContext(AppContext);
  const { publicarPrimerMensaje } = usePrimerMensaje();

  const [mensaje, setMensaje] = useState("");
  const [mensajes, setMensajes] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [imagen, setImagen] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState("");

  // Permite volver a comprobar el origen de los mensajes
  // después de crear una solicitud nueva.
  

  const mensajesFinalRef = useRef(null);

  const usuario = state.user;
  const chatSeleccionado = state.selectedChat;

  const otroUsuarioId =
    chatSeleccionado?.uid || chatSeleccionado?.id;

  const chatId =
    usuario?.uid && otroUsuarioId
      ? [usuario.uid, otroUsuarioId].sort().join("_")
      : null;

  const nombreContacto =
    chatSeleccionado?.name || "Usuario";

  const inicial = nombreContacto.charAt(0).toUpperCase();

  const volverAChats = () => {
    dispatch({
      type: "SELECT_CHAT",
      payload: null,
    });
  };

  // Vista previa de imagen
  useEffect(() => {
    if (!imagen) {
      setVistaPrevia("");
      return;
    }

    const url = URL.createObjectURL(imagen);
    setVistaPrevia(url);

    return () => URL.revokeObjectURL(url);
  }, [imagen]);

  // Escuchar mensajes en tiempo real
  // Primero comprueba si existe un chat aceptado.
  // Si no existe, comprueba si hay una solicitud pendiente.
  
  // Escuchar cambios del chat y sus mensajes

   useEffect(() => {
  setMensajes([]);

  if (!chatId || !usuario?.uid) return;

  let activo = true;
  let origenActual = null;
  let unsubscribeMensajes = null;
  let chatDefinitivoExiste = false;

  const cambiarOrigen = (nuevoOrigen) => {
    if (!activo || origenActual === nuevoOrigen) return;

    origenActual = nuevoOrigen;

    if (unsubscribeMensajes) {
      unsubscribeMensajes();
      unsubscribeMensajes = null;
    }

    setMensajes([]);

    const mensajesRef = collection(
      db,
      nuevoOrigen,
      chatId,
      "messages"
    );

    const q = query(
      mensajesRef,
      orderBy("createdAt", "asc")
    );

    unsubscribeMensajes = onSnapshot(
      q,
      (snapshot) => {
        if (!activo) return;

        const lista = snapshot.docs.map((documento) => ({
          id: documento.id,
          ...documento.data(),
        }));

        setMensajes(lista);
      },
      (error) => {
        console.error("Error al escuchar mensajes:", error);
      }
    );
  };

  // Escuchar el chat definitivo.
  const chatRef = doc(db, "chats", chatId);

  const unsubscribeChat = onSnapshot(
    chatRef,
    (snapshot) => {
      if (!activo) return;

      chatDefinitivoExiste = snapshot.exists();

      if (chatDefinitivoExiste) {
        cambiarOrigen("chats");
      }
    },
    (error) => {
      console.error("Error al escuchar el chat:", error);
    }
  );

  // Escuchar también la solicitud desde el principio.
  // Esto permite detectar su creación aunque todavía no exista
  // el documento del chat definitivo.
  const solicitudRef = doc(db, "chatRequests", chatId);

  const unsubscribeSolicitud = onSnapshot(
    solicitudRef,
    (snapshot) => {
      if (!activo || chatDefinitivoExiste) return;

      if (!snapshot.exists()) return;

      const solicitud = snapshot.data();

   
     if (solicitudSnapshot.exists()) {
       const solicitud = solicitudSnapshot.data();

       console.log("COMPROBACIÓN DE JORGE", {
       usuarioActual: usuario.uid,
       creadorSolicitud: solicitud.senderId,
       destinatario: solicitud.receiverId,
       estado: solicitud.status,
       coincideCreador:
      solicitud.senderId === usuario.uid,
      estadoPendiente:
      solicitud.status === "pending"
      });

     if (
        solicitud.status !== "pending" ||
        solicitud.senderId !== usuario.uid
        ) {
            throw new Error(
           "La solicitud no cumple las condiciones de envío."
          );
         }
      }
       //  const esParticipante =
      //  solicitud.senderId === usuario.uid ||
      //  solicitud.receiverId === usuario.uid;


      if (
        solicitud.status === "pending" &&
        esParticipante
      ) {
        cambiarOrigen("chatRequests");
      }
    },
    (error) => {
      console.error("Error al escuchar la solicitud:", error);
    }
  );

  return () => {
    activo = false;

    unsubscribeChat();
    unsubscribeSolicitud();

    if (unsubscribeMensajes) {
      unsubscribeMensajes();
    }
  };
}, [chatId, usuario?.uid]);
   
 


  // Bajar automáticamente al último mensaje
  useEffect(() => {
    mensajesFinalRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [mensajes]);

  // Seleccionar fotografía
  const seleccionarImagen = (e) => {
    const archivo = e.target.files?.[0];

    if (!archivo) return;

    if (!archivo.type.startsWith("image/")) {
      alert("Selecciona un archivo de imagen.");
      e.target.value = "";
      return;
    }

    if (archivo.size > 5 * 1024 * 1024) {
      alert("La imagen no puede superar los 5 MB.");
      e.target.value = "";
      return;
    }

    setImagen(archivo);
  };

  // Formato de hora
  const obtenerHora = (fecha) => {
    if (!fecha) return "";

    const date = fecha.toDate
      ? fecha.toDate()
      : new Date(fecha);

    if (isNaN(date.getTime())) return "";

    return date.toLocaleTimeString("es-AR", {
      hour: "2-digit",
      minute: "2-digit",
    });
  };
   //////////////////////////////////////////////
  // Enviar mensaje --/////////////////////////
  /////////////////////////////////////////////
  
const enviarMensaje = async (e) => {
  e.preventDefault();

  if (
    !chatId ||
    !usuario?.uid ||
    !otroUsuarioId ||
    enviando
  ) {
    return;
  }

  // Conservamos el texto original.
  const texto = mensaje;

  if (!texto.trim() && !imagen) return;

  setEnviando(true);

  try {
    const chatRef = doc(db, "chats", chatId);
    const solicitudRef = doc(db, "chatRequests", chatId);

    const chatSnapshot = await getDoc(chatRef);

    let destino;
    let destinoRef;

    if (chatSnapshot.exists()) {
      destino = "chats";
      destinoRef = chatRef;
    } else {
      const solicitudSnapshot = await getDoc(solicitudRef);

      if (solicitudSnapshot.exists()) {
        const solicitud = solicitudSnapshot.data();
            console.log("========== DIAGNÓSTICO ==========");
            console.log("UID JORGE:", usuario.uid);
            console.log("CHAT ID:", chatId);
            console.log("SOLICITUD EXISTENTE:", solicitud);
            console.log("SENDER ID:", solicitud.senderId);
            console.log("STATUS:", solicitud.status);
            console.log("================================");

           if (
               solicitud.status !== "pending" ||
               solicitud.senderId !== usuario.uid
             ) {
               throw new Error(
                 "Esta solicitud todavía debe ser aceptada por el destinatario."
                 );
              }
           

      /*  if (
          solicitud.status !== "pending" ||
          solicitud.senderId !== usuario.uid
        ) {
          throw new Error(
            "Esta solicitud todavía debe ser aceptada por el destinatario."
          );
        }     */
      } else {
        await setDoc(solicitudRef, {
          senderId: usuario.uid,
          senderName:
            usuario.name || usuario.displayName || "Usuario",
          senderPhoto:
            usuario.photo || usuario.photoURL || "",
          receiverId: otroUsuarioId,
          status: "pending",
          createdAt: serverTimestamp(),
        });
      }

      destino = "chatRequests";
      destinoRef = solicitudRef;
    }

    const mensajesRef = collection(
      destinoRef,
      "messages"
    );

    let nuevoMensaje;

    if (imagen) {
      const nombreArchivo =
        `${Date.now()}_${imagen.name.replace(
          /[^a-zA-Z0-9._-]/g,
          "_"
        )}`;

      const rutaImagen =
        `${destino}/${chatId}/${nombreArchivo}`;

      const imagenRef = ref(storage, rutaImagen);

      await uploadBytes(imagenRef, imagen);

      const imageUrl = await getDownloadURL(imagenRef);

      nuevoMensaje = {
        senderId: usuario.uid,
        senderName:
          usuario.name || usuario.displayName || "Usuario",
        type: "image",
        imageUrl,
        fileName: imagen.name,
        text: texto,
        createdAt: serverTimestamp(),
      };
    } else {
      nuevoMensaje = {
        senderId: usuario.uid,
        senderName:
          usuario.name || usuario.displayName || "Usuario",
        type: "text",
        text: texto,
        createdAt: serverTimestamp(),
      };
    }

    const ultimoMensaje = imagen
      ? texto.trim()
        ?`📷 ${texto}` 
        : "📷 Imagen"
      : texto;

    let mensajeGuardado = null;

    if (destino === "chatRequests") {
      // Comprobar si ya existe un primer mensaje.
      const mensajesExistentes = await getDocs(mensajesRef);

      if (mensajesExistentes.empty) {
        // El hook es el único responsable de publicar
        // el primer mensaje de la solicitud.
        const resultado = await publicarPrimerMensaje({
          chatId,
          nuevoMensaje,
        });

        if (!resultado.publicado) {
          // Si otro intento ya lo publicó, no duplicarlo.
          setMensaje("");
          setImagen(null);

          const inputImagen = document.getElementById(
            "chat-image-input"
          );

          if (inputImagen) inputImagen.value = "";

          return;
        }
      } else {
        // Los mensajes posteriores siguen el mecanismo habitual.
        mensajeGuardado = await addDoc(
          mensajesRef,
          nuevoMensaje
        );
      }
    } else {
      // En un chat aceptado se mantiene el envío habitual.
      mensajeGuardado = await addDoc(
        mensajesRef,
        nuevoMensaje
      );
    }

    // Actualizar los datos de la solicitud o conversación.
    await setDoc(
      destinoRef,
      {
        participants: [usuario.uid, otroUsuarioId].sort(),
        lastMessage: ultimoMensaje,
        lastMessageSender: usuario.uid,
        lastMessageAt: serverTimestamp(),
      },
      { merge: true }
    );

    // Actualización inmediata solamente para chats definitivos.
    if (destino === "chats" && mensajeGuardado) {
      setMensajes((prev) => {
        if (
          prev.some((msg) => msg.id === mensajeGuardado.id)
        ) {
          return prev;
        }

        return [
          ...prev,
          {
            ...nuevoMensaje,
            id: mensajeGuardado.id,
            createdAt: new Date(),
          },
        ];
      });
    }

    setMensaje("");
    setImagen(null);

    const inputImagen = document.getElementById(
      "chat-image-input"
    );

    if (inputImagen) {
      inputImagen.value = "";
    }

  } catch (error) {
    console.error("Error real al enviar:", error);

    alert(
      error.message ||
      "No se pudo enviar el mensaje. Revisa la consola."
    );

  } finally {
    setEnviando(false);
  }
};

      
       

////// estilos   ///////////////////////
  const estilos = {
    contenedor: {
      display: "flex",
      flexDirection: "column",
      height: "100%",
      minHeight: 0,
      width: "100%",
      background: "#efeae2",
      borderRadius: 0,
      overflow: "hidden",
      boxShadow: "none",
    },

    cabecera: {
      background: "#075e54",
      color: "white",
      padding: "14px 20px",
      display: "flex",
      alignItems: "center",
      gap: "12px",
    },

    avatar: {
      width: "44px",
      height: "44px",
      borderRadius: "50%",
      background: "#d9fdd3",
      color: "#075e54",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      fontSize: "20px",
      fontWeight: "bold",
    },

    zonaMensajes: {
      flex: 1,
      overflowY: "auto",
      padding: "20px",
      display: "flex",
      flexDirection: "column",
      gap: "10px",
      backgroundColor: "#efeae2",
      backgroundImage:
        "radial-gradient(rgba(120,100,80,0.08) 1px, transparent 1px)",
      backgroundSize: "20px 20px",
    },

    burbujaBase: {
      maxWidth: "75%",
      minWidth: "70px",
      padding: "9px 12px 6px",
      borderRadius: "10px",
      boxShadow: "0 1px 2px rgba(0,0,0,0.12)",
      overflowWrap: "anywhere",
    },

    formulario: {
      background: "#f0f2f5",
      padding: "12px",
      display: "flex",
      alignItems: "center",
      gap: "10px",
    },

    entrada: {
      flex: 1,
      minWidth: 0,
      border: "none",
      outline: "none",
      borderRadius: "25px",
      padding: "13px 18px",
      fontSize: "15px",
      background: "white",
    },

    botonEnviar: {
      border: "none",
      borderRadius: "50%",
      width: "45px",
      height: "45px",
      background: "#075e54",
      color: "white",
      fontSize: "20px",
      cursor: "pointer",
    },
  };

  return (
    <div style={estilos.contenedor}>

      {chatSeleccionado ? (
        <>
          {/* CABECERA */}
          <header style={estilos.cabecera}>

            {/* BOTÓN VOLVER: SOLO EN CELULAR */}
            <button
              type="button"
              className="boton-volver-chat"
              onClick={volverAChats}
              title="Volver a los chats"
            >
              ←
            </button>

            <div style={estilos.avatar}>
              {inicial}
            </div>

            <div>
              <div
                style={{
                  fontWeight: "bold",
                  fontSize: "16px",
                }}
              >
                {nombreContacto}
              </div>

              <div
                style={{
                  fontSize: "12px",
                  opacity: 0.85,
                }}
              >
                Conversación privada
              </div>
            </div>
          </header>

          {/* MENSAJES */}
          <div style={estilos.zonaMensajes}>

            {mensajes.length === 0 && (
              <div
                style={{
                  textAlign: "center",
                  margin: "auto",
                  background: "#fff",
                  padding: "15px 20px",
                  borderRadius: "10px",
                  color: "#667781",
                  fontSize: "14px",
                }}
              >
                ¡Comienza la conversación!
              </div>
            )}

            {mensajes.map((msg) => {
              const esMio = msg.senderId === usuario.uid;

              return (
                <div
                  key={msg.id}
                  style={{
                    display: "flex",
                    justifyContent: esMio
                      ? "flex-end"
                      : "flex-start",
                  }}
                >
                  <div
                    style={{
                      ...estilos.burbujaBase,
                      background: esMio
                        ? "#d9fdd3"
                        : "#ffffff",
                      borderTopRightRadius: esMio
                        ? "3px"
                        : "10px",
                      borderTopLeftRadius: esMio
                        ? "10px"
                        : "3px",
                    }}
                  >
                    {!esMio && (
                      <div
                        style={{
                          fontSize: "12px",
                          color: "#075e54",
                          fontWeight: "bold",
                          marginBottom: "4px",
                        }}
                      >
                        {msg.senderName}
                      </div>
                    )}

                    {msg.type === "image" && msg.imageUrl && (
                      <a
                        href={msg.imageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <img
                          src={msg.imageUrl}
                          alt="Imagen enviada"
                          loading="lazy"
                          style={{
                            display: "block",
                            width: "100%",
                            maxWidth: "250px",
                            maxHeight: "280px",
                            objectFit: "contain",
                            borderRadius: "8px",
                            marginBottom: "5px",
                          }}
                        />
                      </a>
                    )}

                    {msg.text && (
                      <div
                        style={{
                          fontSize: "15px",
                          color: "#111b21",
                          lineHeight: "1.45",
                          whiteSpace: "pre-wrap",
                        }}
                      >
                        {msg.text}
                      </div>
                    )}

                    <div
                      style={{
                        fontSize: "10px",
                        color: "#667781",
                        textAlign: "right",
                        marginTop: "4px",
                      }}
                    >
                      {obtenerHora(msg.createdAt)}

                      {esMio && (
                        <span
                          style={{
                            color: "#53a7c5",
                            marginLeft: "5px",
                            fontSize: "13px",
                          }}
                        >
                          ✓✓
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            <div ref={mensajesFinalRef} />
          </div>

          {/* VISTA PREVIA DE IMAGEN */}
          {vistaPrevia && (
            <div
              style={{
                background: "#f0f2f5",
                padding: "10px 15px",
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
              <img
                src={vistaPrevia}
                alt="Vista previa"
                style={{
                  width: "65px",
                  height: "65px",
                  objectFit: "cover",
                  borderRadius: "8px",
                }}
              />

              <button
                type="button"
                onClick={() => {
                  setImagen(null);

                  const input = document.getElementById(
                    "chat-image-input"
                  );

                  if (input) input.value = "";
                }}
                style={{
                  border: "none",
                  background: "#e4e6eb",
                  borderRadius: "20px",
                  padding: "8px 12px",
                  cursor: "pointer",
                }}
              >
                Quitar imagen ✕
              </button>
            </div>
          )}

          {/* FORMULARIO */}
          <form
            onSubmit={enviarMensaje}
            style={estilos.formulario}
          >
            <label
              htmlFor="chat-image-input"
              title="Adjuntar fotografía"
              style={{
                fontSize: "25px",
                cursor: "pointer",
                color: "#54656f",
                padding: "5px",
              }}
            >
              📎
            </label>

            <input
              id="chat-image-input"
              type="file"
              accept="image/*"
              onChange={seleccionarImagen}
              disabled={enviando}
              style={{ display: "none" }}
            />

            <input
              type="text"
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder="Escribe un mensaje..."
              style={estilos.entrada}
              disabled={enviando}
            />

            <button
              type="submit"
              disabled={
                (!mensaje.trim() && !imagen) || enviando
              }
              style={{
                ...estilos.botonEnviar,
                opacity:
                  (!mensaje.trim() && !imagen) || enviando
                    ? 0.5
                    : 1,
              }}
              title="Enviar mensaje"
            >
              ➤
            </button>
          </form>
        </>
      ) : (
        <div
          style={{
            flex: 1,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            color: "#667781",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div style={{ fontSize: "65px" }}>💬</div>
          <h2>Selecciona un chat</h2>
          <p>
            Elige un contacto para comenzar a conversar.
          </p>
        </div>
      )}
    </div>
  );
}

export default Chat;