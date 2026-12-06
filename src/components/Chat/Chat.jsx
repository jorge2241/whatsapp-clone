import { AppContext } from "../../context/AppContext";
import { useContext, useState, useEffect, useRef } from "react";

import {
  doc,
  setDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../../servicios/firebase";

import useMensajes from "../../hooks/useMensajes";
import useEnviarMensaje from "../../hooks/useEnviarMensaje";
import useImagenes from "../../hooks/useImagenes";
import usePrimerMensaje from "../../hooks/usePrimerMensaje";

import ChatHeader from "../ChatHeader/ChatHeader";
import MessagesList from "../MessagesList/MessagesList";
import ImagePreview from "../ImagePreview/ImagePreview";
import MessageInput from "../MessageInput/MessageInput";
import EmptyChat from "../EmptyChat/EmptyChat";

import "./Chat.css";

function Chat() {
  const { state, dispatch } = useContext(AppContext);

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

  // HOOK DE MENSAJES
  const {
    mensajes,
    mensajesGuardados,
    setMensajesGuardados,
    mensajesFinalRef,
  } = useMensajes(chatId, usuario?.uid);

  // HOOK DE IMÁGENES
  const {
    imagen,
    vistaPrevia,
    seleccionarImagen,
    quitarImagen,
    subirImagen,
  } = useImagenes();

  // HOOK DEL PRIMER MENSAJE
  const { publicarPrimerMensaje } = usePrimerMensaje();

  // Estados del componente
  const [mensaje, setMensaje] = useState("");
  const [menuAbierto, setMenuAbierto] = useState(false);

  const [configuracionGuardada, setConfiguracionGuardada] =
    useState({
      settingId: null,
      data: {},
    });

  const [modal, setModal] = useState(null);
  const accionModalRef = useRef(null);

  // Configuración de la conversación actual
  const configuracion =
    configuracionGuardada.settingId === settingId
      ? configuracionGuardada.data
      : {};

  // HOOK DE ENVÍO
  const {
    enviarMensaje,
    enviando,
  } = useEnviarMensaje({
    usuario,
    otroUsuarioId,
    chatId,
    mensaje,
    setMensaje,
    imagen,
    quitarImagen,
    configuracion,
    publicarPrimerMensaje,
    setMensajesGuardados,
    subirImagen,
  });

  // Volver a la lista de chats
  const volverAChats = () => {
    setMenuAbierto(false);

    dispatch({
      type: "SELECT_CHAT",
      payload: null,
    });
  };

  // Escuchar configuración personal
  useEffect(() => {
    if (!settingId) return;

    const settingRef = doc(db, "chatSettings", settingId);

    const cancelar = onSnapshot(
      settingRef,
      (snapshot) => {
        setConfiguracionGuardada({
          settingId,
          data: snapshot.exists()
            ? snapshot.data()
            : {},
        });
      },
      (error) => {
        console.error(
          "Error al escuchar configuración:",
          error
        );
      }
    );

    return () => cancelar();
  }, [settingId]);

  // MODALES
  const abrirModal = ({
    titulo,
    mensaje,
    confirmar = "Aceptar",
    cancelar = "Cancelar",
    peligro = false,
    accion = null,
  }) => {
    accionModalRef.current = accion;

    setModal({
      titulo,
      mensaje,
      confirmar,
      cancelar,
      peligro,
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
      cancelar: null,
    });
  };

  // ACTUALIZAR CONFIGURACIÓN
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

      if (
        cambios.archived === true ||
        cambios.deleted === true
      ) {
        dispatch({
          type: "SELECT_CHAT",
          payload: null,
        });
      }
    } catch (error) {
      console.error(
        "Error al actualizar configuración:",
        error
      );

      mostrarAviso(
        "Error",
        "No se pudo actualizar la configuración."
      );
    }
  };

  // ACCIONES DEL MENÚ
  const marcarComoLeido = () => {
    actualizarConfiguracion({
      unread: false,
    });
  };

  const archivarConversacion = () => {
    abrirModal({
      titulo: "Archivar conversación",
      mensaje: "¿Querés archivar esta conversación?",
      confirmar: "Archivar",
      accion: () =>
        actualizarConfiguracion({
          archived: true,
        }),
    });
  };

  const desarchivarConversacion = () => {
    actualizarConfiguracion({
      archived: false,
    });
  };

  const eliminarConversacion = () => {
    abrirModal({
      titulo: "Eliminar conversación",
      mensaje:
        "¿Querés eliminar esta conversación de tu lista? Los mensajes compartidos no se borrarán.",
      confirmar: "Eliminar",
      peligro: true,
      accion: () =>
        actualizarConfiguracion({
          deleted: true,
        }),
    });
  };

  const bloquearContacto = () => {
    const estaBloqueado =
      configuracion.blocked === true;

    abrirModal({
      titulo: estaBloqueado
        ? "Desbloquear contacto"
        : "Bloquear contacto",

      mensaje: estaBloqueado
        ? "¿Querés desbloquear este contacto?"
        : "¿Querés bloquear este contacto?",

      confirmar: estaBloqueado
        ? "Desbloquear"
        : "Bloquear",

      peligro: !estaBloqueado,

      accion: () =>
        actualizarConfiguracion({
          blocked: !estaBloqueado,
        }),
    });
  };

  // FORMATO DE HORA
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
            <h3 id="modal-titulo">
              {modal.titulo}
            </h3>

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
                  modal.peligro
                    ? "modal-peligro"
                    : "modal-confirmar"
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