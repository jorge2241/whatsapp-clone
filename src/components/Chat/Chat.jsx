import { AppContext } from "../../context/AppContext";
import { useContext, useState } from "react";

import useMensajes from "../../hooks/useMensajes";
import useEnviarMensaje from "../../hooks/useEnviarMensaje";
import useImagenes from "../../hooks/useImagenes";
import usePrimerMensaje from "../../hooks/usePrimerMensaje";
import useConfiguracionChat from "../../hooks/useConfiguracionChat";
import useModal from "../../hooks/useModal";

import ChatHeader from "../ChatHeader/ChatHeader";
import MessagesList from "../MessagesList/MessagesList";
import ImagePreview from "../ImagePreview/ImagePreview";
import MessageInput from "../MessageInput/MessageInput";
import EmptyChat from "../EmptyChat/EmptyChat";
import ChatModal from "../ChatModal/ChatModal";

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

  // ESTADOS
  const [mensaje, setMensaje] = useState("");
  const [menuAbierto, setMenuAbierto] = useState(false);

  // HOOK DE MODALES
  const {
    modal,
    abrirModal,
    cerrarModal,
    confirmarModal,
    mostrarAviso,
  } = useModal();

  // HOOK DE CONFIGURACIÓN
  const {
    configuracion,
    marcarComoLeido,
    archivarConversacion,
    desarchivarConversacion,
    eliminarConversacion,
    bloquearContacto,
  } = useConfiguracionChat({
    usuario,
    chatId,
    settingId,
    dispatch,
    setMenuAbierto,
    abrirModal,
    mostrarAviso,
  });

  // HOOK DE MENSAJES
  const {
    mensajes,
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

  // VOLVER A LOS CHATS
  const volverAChats = () => {
    setMenuAbierto(false);

    dispatch({
      type: "SELECT_CHAT",
      payload: null,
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

      <ChatModal
        modal={modal}
        cerrarModal={cerrarModal}
        confirmarModal={confirmarModal}
      />

    </div>
  );
}

export default Chat;