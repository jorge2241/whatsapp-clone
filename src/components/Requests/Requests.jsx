import { useContext, useState } from "react";
import { AppContext } from "../../context/AppContext";

import {
  collection,
  doc,
  getDocs,
  query,
  orderBy,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../../servicios/firebase";

import "./Requests.css";

function Requests() {
  const { state, dispatch } = useContext(AppContext);
  const [procesando, setProcesando] = useState(null);

  const solicitudes = state.requests || [];

  const aceptarSolicitud = async (solicitud) => {
    if (procesando) return;

    if (!state.user?.uid) {
      alert("No se pudo identificar al usuario actual.");
      return;
    }

    setProcesando(solicitud.id);

    try {
      // Verificar que la solicitud corresponda al usuario receptor.
      if (
        solicitud.receiverId &&
        solicitud.receiverId !== state.user.uid
      ) {
        throw new Error(
          "Esta solicitud no pertenece al usuario actual."
        );
      }

      // Buscar al usuario que inició la solicitud.
      const otroUsuario = state.chats.find(
        (usuario) => usuario.uid === solicitud.senderId
      );

      if (!otroUsuario) {
        throw new Error(
          "No se encontró al usuario que inició la solicitud."
        );
      }

      const chatId = solicitud.id;

      const solicitudRef = doc(db, "chatRequests", chatId);

      const mensajesPendientesRef = collection(
        solicitudRef,
        "messages"
      );

      // Obtener los mensajes en orden cronológico.
      const consultaMensajes = query(
        mensajesPendientesRef,
        orderBy("createdAt", "asc")
      );

      const mensajesPendientes = await getDocs(
        consultaMensajes
      );

      if (mensajesPendientes.empty) {
        throw new Error(
          "La solicitud no contiene mensajes."
        );
      }

      const chatRef = doc(db, "chats", chatId);

      const ultimoMensajeDoc =
        mensajesPendientes.docs[
          mensajesPendientes.docs.length - 1
        ];

      const ultimoMensaje = ultimoMensajeDoc.data();

      // Preparar la operación atómica.
      const batch = writeBatch(db);

      // Crear los datos generales del chat.
      batch.set(
        chatRef,
        {
          participants: [
            state.user.uid,
            solicitud.senderId,
          ].sort(),

          lastMessage:
            ultimoMensaje.texto ||
            ultimoMensaje.text ||
            (ultimoMensaje.imageUrl
              ? "📷 Imagen"
              : ""),

          lastMessageSender: ultimoMensaje.senderId,

          lastMessageAt:
            ultimoMensaje.createdAt ||
            serverTimestamp(),
        },
        { merge: true }
      );

      // Copiar todos los mensajes conservando sus IDs.
      mensajesPendientes.docs.forEach((mensajeDoc) => {
        const mensajeDestinoRef = doc(
          db,
          "chats",
          chatId,
          "messages",
          mensajeDoc.id
        );

        batch.set(
          mensajeDestinoRef,
          mensajeDoc.data()
        );

        // Eliminar el mensaje original.
        batch.delete(mensajeDoc.ref);
      });

      // Conservar la solicitud como registro histórico.
      batch.update(solicitudRef, {
        status: "accepted",
        acceptedAt: serverTimestamp(),
      });

      // Ejecutar todas las operaciones juntas.
      await batch.commit();

      // Abrir el chat con el contacto.
      dispatch({
        type: "SELECT_CHAT",
        payload: otroUsuario,
      });

    } catch (error) {
      console.error(
        "Error al establecer la comunicación:",
        error
      );

      alert(
        error.message ||
        "No se pudo establecer la comunicación."
      );

    } finally {
      setProcesando(null);
    }
  };

  if (solicitudes.length === 0) {
    return null;
  }

  return (
    <div className="requests-container">

      <h3 className="requests-title">
        Solicitudes de chat

        <span className="requests-count">
          {solicitudes.length}
        </span>
      </h3>

      <div className="requests-list">

        {solicitudes.map((solicitud) => (
          <div
            key={solicitud.id}
            className="request-item"
            onClick={() => aceptarSolicitud(solicitud)}
            style={{
              cursor: procesando
                ? "wait"
                : "pointer",

              opacity:
                procesando === solicitud.id
                  ? 0.6
                  : 1,
            }}
          >

            <img
              src={
                solicitud.senderPhoto ||
                "/avatar-default.png"
              }
              alt={
                solicitud.senderName || "Usuario"
              }
              className="request-avatar"
            />

            <div className="request-info">

              <strong>
                {solicitud.senderName ||
                  "Nuevo contacto"}
              </strong>

              <p>
                {procesando === solicitud.id
                  ? "Estableciendo comunicación..."
                  : "Te envió una solicitud de chat"}
              </p>

            </div>

            <span className="request-arrow">
              ›
            </span>

          </div>
        ))}

      </div>

      {procesando && (
        <div className="request-loading">
          Estableciendo comunicación...
        </div>
      )}

    </div>
  );
}

export default Requests;