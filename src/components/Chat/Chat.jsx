import { AppContext } from "../../context/AppContext";
import { useContext, useState, useEffect, useRef, useMemo } from "react";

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
import ChatHeader from "../ChatHeader/ChatHeader";
import MessagesList from "../MessagesList/MessagesList";
import ImagePreview from "../ImagePreview/ImagePreview";
import MessageInput from "../MessageInput/MessageInput";
import EmptyChat from "../EmptyChat/EmptyChat";

import "./Chat.css";

function Chat() {
  const { state, dispatch } = useContext(AppContext);
  const { publicarPrimerMensaje } = usePrimerMensaje();

  const [mensaje, setMensaje] = useState("");
  const [mensajesGuardados, setMensajesGuardados] = useState({
    chatId: null,
    items: [],
  });
  const [enviando, setEnviando] = useState(false);
  const [imagen, setImagen] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState("");

  const [menuAbierto, setMenuAbierto] = useState(false);
  const [configuracionGuardada, setConfiguracionGuardada] = useState({
    settingId: null,
    data: {},
  });

  const mensajesFinalRef = useRef(null);
  const vistaPreviaRef = useRef("");

  const [modal, setModal] = useState(null);
  const accionModalRef = useRef(null);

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
      ? `${usuario.uid}_${chatId}` 
      : null;

  // Mostrar solamente los mensajes de la conversación actual.
  const mensajes = useMemo(
    () =>
        mensajesGuardados.chatId === chatId
        ? mensajesGuardados.items
        : [],
        [mensajesGuardados.chatId, mensajesGuardados.items, chatId]
        );

  // Mostrar solamente la configuración de la conversación actual.
  const configuracion =
    configuracionGuardada.settingId === settingId
      ? configuracionGuardada.data
      : {};

  // Limpiar la imagen seleccionada y liberar su URL.
  const quitarImagen = () => {
    if (vistaPreviaRef.current) {
      URL.revokeObjectURL(vistaPreviaRef.current);
      vistaPreviaRef.current = "";
    }

    setVistaPrevia("");
    setImagen(null);
  };

  // Liberar la URL si el componente se desmonta.
  useEffect(() => {
    return () => {
      if (vistaPreviaRef.current) {
        URL.revokeObjectURL(vistaPreviaRef.current);
      }
    };
  }, []);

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
    if (!settingId) return;

    const settingRef = doc(db, "chatSettings", settingId);

    const cancelar = onSnapshot(
      settingRef,
      (snapshot) => {
        setConfiguracionGuardada({
          settingId,
          data: snapshot.exists() ? snapshot.data() : {},
        });
      },
      (error) => {
        console.error("Error al escuchar configuración:", error);
      }
    );

    return () => cancelar();
  }, [settingId]);

  // cambio de ventana de windows (windows confirm)  a uasr MODAL

const abrirModal = ({
  titulo,
  mensaje,
  confirmar = "Aceptar",
  cancelar = "Cancelar",
  peligro = false,
  accion = null
}) => {
  accionModalRef.current = accion;

  setModal({
    titulo,
    mensaje,
    confirmar,
    cancelar,
    peligro
  });
};

const cerrarModal = () => {
  setModal(null);
  accionModalRef.current = null;
};

const confirmarModal = async () => {
  const accion = accionModalRef.current;

  cerrarModal();

  if (accion) {
    await accion();
  }
};

const mostrarAviso = (titulo, mensaje) => {
  abrirModal({
    titulo,
    mensaje,
    cancelar: null
  });
};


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
      
       mostrarAviso(
                      "Error",
                      "No se pudo actualizar la configuración."
                   );

    }
  };

  // Acciones del menú.
 
const marcarComoLeido = () => {
  actualizarConfiguracion({
    unread: false
  });
};

const archivarConversacion = () => {
  abrirModal({
    titulo: "Archivar conversación",
    mensaje: "¿Querés archivar esta conversación?",
    confirmar: "Archivar",
    accion: () => actualizarConfiguracion({
      archived: true
    })
  });
};

const desarchivarConversacion = () => {
  actualizarConfiguracion({
    archived: false
  });
};

const eliminarConversacion = () => {
  abrirModal({
    titulo: "Eliminar conversación",
    mensaje: "¿Querés eliminar esta conversación de tu lista? Los mensajes compartidos no se borrarán.",
    confirmar: "Eliminar",
    peligro: true,
    accion: () => actualizarConfiguracion({
      deleted: true
    })
  });
};

const bloquearContacto = () => {
  const estaBloqueado = configuracion.blocked === true;

  abrirModal({
    titulo: estaBloqueado
      ? "Desbloquear contacto"
      : "Bloquear contacto",
    mensaje: estaBloqueado
      ? "¿Querés desbloquear este contacto?"
      : "¿Querés bloquear este contacto?",
    confirmar: estaBloqueado ? "Desbloquear" : "Bloquear",
    peligro: !estaBloqueado,
    accion: () => actualizarConfiguracion({
      blocked: !estaBloqueado
    })
  });
};

  // Escuchar el chat definitivo o la solicitud pendiente.
  useEffect(() => {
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

          setMensajesGuardados({
            chatId,
            items: lista,
          });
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

    quitarImagen();

    const url = URL.createObjectURL(archivo);

    vistaPreviaRef.current = url;

    setVistaPrevia(url);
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
        setMensajesGuardados((prev) => {
          const actuales =
            prev.chatId === chatId ? prev.items : [];

          if (actuales.some((msg) => msg.id === mensajeIdGuardado)) {
            return prev;
          }

          return {
            chatId,
            items: [
              ...actuales,
              {
                ...nuevoMensaje,
                id: mensajeIdGuardado,
                createdAt: new Date(),
              },
            ],
          };
        });
      }

      setMensaje("");
      quitarImagen();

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
          <ChatHeader
            inicial={inicial}
            nombreContacto={nombreContacto}
            menuAbierto={menuAbierto}
            setMenuAbierto={setMenuAbierto}
            configuracion={configuracion}
            marcarComoLeido={marcarComoLeido}
            desarchivarConversacion={desarchivarConversacion}
            archivarConversacion={archivarConversacion}
            eliminarConversacion={eliminarConversacion}
            bloquearContacto={bloquearContacto}
            volverAChats={volverAChats}
          />

          <MessagesList
            mensajes={mensajes}
            usuarioId={usuario.uid}
            obtenerHora={obtenerHora}
            mensajesFinalRef={mensajesFinalRef}
          />

          <ImagePreview
            vistaPrevia={vistaPrevia}
            quitarImagen={quitarImagen}
          />

          <MessageInput
            enviarMensaje={enviarMensaje}
            mensaje={mensaje}
            setMensaje={setMensaje}
            seleccionarImagen={seleccionarImagen}
            enviando={enviando}
            configuracion={configuracion}
            imagen={imagen}
          />
        </>
      ) : (
        <EmptyChat />
      )}

      {modal && (
               <div
                   className="modal-overlay"
                   onClick={cerrarModal}
               >
              <div
                  className="modal-contenido"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="modal-titulo"
                  onClick={(e) => e.stopPropagation()}
             >
              <h3 id="modal-titulo">{modal.titulo}</h3>

              <p>{modal.mensaje}</p>

              <div className="modal-acciones">
                   {modal.cancelar && (
                  <button
                   type="button"
                   className="modal-boton modal-cancelar"
                   onClick={cerrarModal}
                  >
              {modal.cancelar}
              </button>
              )}

             <button
              type="button"
               className={`modal-boton ${
               modal.peligro ? "modal-peligro" : "modal-confirmar"
                }`}
                 onClick={confirmarModal}
             >
               {modal.confirmar}
            </button>
      </div>
    </div>
  </div>
)}   


    </div>
  );
}

export default Chat;