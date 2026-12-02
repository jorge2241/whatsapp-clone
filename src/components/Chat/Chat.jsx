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

import "./Chat.css";

function Chat() {
  const { state, dispatch } = useContext(AppContext);
  const { publicarPrimerMensaje } = usePrimerMensaje();

  const [mensaje, setMensaje] = useState("");
  const [mensajes, setMensajes] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [imagen, setImagen] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState("");

  // Estados del menú y configuración personal.
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [configuracion, setConfiguracion] = useState({});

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

  const settingId =
    usuario?.uid && chatId
      ?`${usuario.uid}_${chatId}` 
      : null;

  // Volver a la lista de chats.
  const volverAChats = () => {
    setMenuAbierto(false);

    dispatch({
      type: "SELECT_CHAT",
      payload: null,
    });
  };

  // Escuchar configuración personal de esta conversación.
  useEffect(() => {
    if (!settingId) {
      setConfiguracion({});
      return;
    }

    const settingRef = doc(db, "chatSettings", settingId);

    const cancelar = onSnapshot(
      settingRef,
      (snapshot) => {
        if (snapshot.exists()) {
          setConfiguracion(snapshot.data());
        } else {
          setConfiguracion({});
        }
      },
      (error) => {
        console.error("Error al escuchar configuración:", error);
      }
    );

    return () => cancelar();
  }, [settingId]);

  // Crear o actualizar configuración personal.
  const actualizarConfiguracion = async (cambios) => {
    if (!usuario?.uid || !chatId || !settingId) return;

    try {
      await setDoc(
        doc(db, "chatSettings", settingId),
        {
          userId: usuario.uid,
          chatId,
          archived: false,
          unread: false,
          blocked: false,
          deleted: false,
          ...configuracion,
          ...cambios,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      setMenuAbierto(false);

      if (cambios.archived === true || cambios.deleted === true) {
        dispatch({
          type: "SELECT_CHAT",
          payload: null,
        });
      }
    } catch (error) {
      console.error("Error al actualizar configuración:", error);
      alert("No se pudo actualizar la configuración.");
    }
  };

  // Acciones del menú.
  const marcarComoNoLeido = () => {
    actualizarConfiguracion({
      unread: !configuracion.unread,
    });
  };

  const archivarConversacion = () => {
    const confirmar = window.confirm(
      "¿Querés archivar esta conversación?"
    );

    if (confirmar) {
      actualizarConfiguracion({
        archived: true,
      });
    }
  };

  const desarchivarConversacion = () => {
    actualizarConfiguracion({
      archived: false,
    });
  };

  const eliminarConversacion = () => {
    const confirmar = window.confirm(
      "¿Querés eliminar esta conversación de tu lista? Los mensajes compartidos no se borrarán."
    );

    if (confirmar) {
      actualizarConfiguracion({
        deleted: true,
      });
    }
  };

  const bloquearContacto = () => {
    const estaBloqueado = configuracion.blocked === true;

    const confirmar = window.confirm(
      estaBloqueado
        ? "¿Querés desbloquear este contacto?"
        : "¿Querés bloquear este contacto?"
    );

    if (confirmar) {
      actualizarConfiguracion({
        blocked: !estaBloqueado,
      });
    }
  };

  // Vista previa de imagen.
  useEffect(() => {
    if (!imagen) {
      setVistaPrevia("");
      return;
    }

    const url = URL.createObjectURL(imagen);
    setVistaPrevia(url);

    return () => URL.revokeObjectURL(url);
  }, [imagen]);

  // Escuchar el chat definitivo o la solicitud pendiente.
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

    const solicitudRef = doc(db, "chatRequests", chatId);

    const unsubscribeSolicitud = onSnapshot(
      solicitudRef,
      (snapshot) => {
        if (!activo || chatDefinitivoExiste) return;

        if (!snapshot.exists()) return;

        const solicitud = snapshot.data();

        const esParticipante =
          solicitud.senderId === usuario.uid ||
          solicitud.receiverId === usuario.uid;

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

  // Bajar automáticamente al último mensaje.
  useEffect(() => {
    mensajesFinalRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [mensajes]);

  // Seleccionar fotografía.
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

  // Formato de hora.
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

  // Enviar mensaje.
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

    if (configuracion.blocked) {
      alert("Bloqueaste a este contacto. No podés enviarle mensajes.");
      return;
    }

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

          if (
            solicitud.status !== "pending" ||
            solicitud.senderId !== usuario.uid
          ) {
            throw new Error(
              "Esta solicitud todavía debe ser aceptada por el destinatario."
            );
          }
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

      // Guardar el mensaje y obtener su ID.
      let mensajeIdGuardado = null;

      if (destino === "chatRequests") {
        const mensajesExistentes = await getDocs(mensajesRef);

        if (mensajesExistentes.empty) {
          // Publicar el primer mensaje mediante el hook.
          const resultado = await publicarPrimerMensaje({
            chatId,
            nuevoMensaje,
          });

          if (!resultado.publicado) {
            throw new Error(
              "El primer mensaje ya fue publicado. Actualizá la conversación."
            );
          }

          mensajeIdGuardado = resultado.mensajeId;
        } else {
          // Los mensajes siguientes se agregan normalmente.
          const mensajeGuardado = await addDoc(
            mensajesRef,
            nuevoMensaje
          );

          mensajeIdGuardado = mensajeGuardado.id;
        }
      } else {
        const mensajeGuardado = await addDoc(
          mensajesRef,
          nuevoMensaje
        );

        mensajeIdGuardado = mensajeGuardado.id;
      }

      // Actualizar los datos de la conversación.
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

      // Mostrar inmediatamente el mensaje enviado.
      if (mensajeIdGuardado) {
        setMensajes((prev) => {
          if (prev.some((msg) => msg.id === mensajeIdGuardado)) {
            return prev;
          }

          return [
            ...prev,
            {
              ...nuevoMensaje,
              id: mensajeIdGuardado,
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
      console.error("Error al enviar mensaje:", error);

      alert(
        error.message ||
        "No se pudo enviar el mensaje. Revisa la consola."
      );

    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="chat-contenedor">
      {chatSeleccionado ? (
        <>
          {/* CABECERA */}
          <header className="chat-cabecera">
            <button
              type="button"
              className="boton-volver-chat"
              onClick={volverAChats}
              title="Volver a los chats"
            >
              ←
            </button>

            <div className="chat-avatar">
              {inicial}
            </div>

            <div className="chat-datos-contacto">
              <div className="chat-nombre">
                {nombreContacto}
              </div>

              <div className="chat-estado">
                Conversación privada
              </div>
            </div>

            {/* MENÚ DE OPCIONES */}
            <div className="chat-menu-contenedor">
              <button
                type="button"
                className="chat-menu-boton"
                onClick={() => setMenuAbierto(!menuAbierto)}
                title="Opciones de conversación"
              >
                ⋮
              </button>

              {menuAbierto && (
                <div
                  className="chat-menu"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="chat-menu-opcion"
                    onClick={marcarComoNoLeido}
                  >
                    {configuracion.unread
                      ? "Marcar como leído"
                      : "Marcar como no leído"}
                  </button>

                  <button
                    type="button"
                    className="chat-menu-opcion"
                    onClick={
                      configuracion.archived
                        ? desarchivarConversacion
                        : archivarConversacion
                    }
                  >
                    {configuracion.archived
                      ? "Desarchivar conversación"
                      : "Archivar conversación"}
                  </button>

                  <button
                    type="button"
                    className="chat-menu-opcion"
                    onClick={eliminarConversacion}
                  >
                    Eliminar conversación
                  </button>

                  <button
                    type="button"
                    className="chat-menu-opcion"
                    onClick={bloquearContacto}
                  >
                    {configuracion.blocked
                      ? "Desbloquear contacto"
                      : "Bloquear contacto"}
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* MENSAJES */}
          <div className="chat-zona-mensajes">
            {mensajes.length === 0 && (
              <div className="chat-vacio">
                ¡Comienza la conversación!
              </div>
            )}

            {mensajes.map((msg) => {
              const esMio = msg.senderId === usuario.uid;

              return (
                <div
                  key={msg.id}
                  className={`chat-mensaje-fila ${
                    esMio ? "mio" : "otro"
                  }`}
                >
                  <div
                    className={`chat-burbuja ${
                      esMio ? "mio" : "otro"
                    }`}
                  >
                    {!esMio && (
                      <div className="chat-emisor">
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
                          className="chat-imagen"
                        />
                      </a>
                    )}

                    {msg.text && (
                      <div className="chat-texto">
                        {msg.text}
                      </div>
                    )}

                    <div className="chat-hora">
                      {obtenerHora(msg.createdAt)}

                      {esMio && (
                        <span className="chat-visto">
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
            <div className="chat-vista-previa">
              <img
                src={vistaPrevia}
                alt="Vista previa"
              />

              <button
                type="button"
                className="chat-quitar-imagen"
                onClick={() => {
                  setImagen(null);

                  const input = document.getElementById(
                    "chat-image-input"
                  );

                  if (input) input.value = "";
                }}
              >
                Quitar imagen ✕
              </button>
            </div>
          )}

          {/* FORMULARIO */}
          <form
            onSubmit={enviarMensaje}
            className="chat-formulario"
          >
            <label
              htmlFor="chat-image-input"
              title="Adjuntar fotografía"
              className="chat-adjuntar"
            >
              📎
            </label>

            <input
              id="chat-image-input"
              type="file"
              accept="image/*"
              onChange={seleccionarImagen}
              disabled={enviando || configuracion.blocked}
              className="chat-input-archivo"
            />

            <input
              type="text"
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
              placeholder={
                configuracion.blocked
                  ? "Contacto bloqueado"
                  : "Escribe un mensaje..."
              }
              className="chat-entrada"
              disabled={enviando || configuracion.blocked}
            />

            <button
              type="submit"
              disabled={
                (!mensaje.trim() && !imagen) ||
                enviando ||
                configuracion.blocked
              }
              className="chat-boton-enviar"
              title="Enviar mensaje"
            >
              ➤
            </button>
          </form>
        </>
      ) : (
        <div className="chat-sin-seleccion">
          <div className="chat-icono-vacio">
            💬
          </div>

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