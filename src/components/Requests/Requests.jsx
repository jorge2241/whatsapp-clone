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
import Avatar from "../Avatar/Avatar";

function Requests() {
  const { state, dispatch } = useContext(AppContext);

  const [procesando, setProcesando] = useState(null);

  const [preferenciaExpansion, setPreferenciaExpansion] = useState({
    key: null,
    expandido: true,
  });

  const solicitudes = state.requests || [];

  // La expansión se calcula sin utilizar un efecto.
  // Si llegan nuevas solicitudes, se abren automáticamente.
  const solicitudesKey = solicitudes
    .map((solicitud) => solicitud.id)
    .join("|");

  const expandido =
    solicitudes.length > 0 &&
    (
      preferenciaExpansion.key === solicitudesKey
        ? preferenciaExpansion.expandido
        : true
    );

  const aceptarSolicitud = async (solicitud) => {
    if (procesando) return;

    if (!state.user?.uid) {
      alert("No se pudo identificar al usuario actual.");
      return;
    }

    setProcesando(solicitud.id);

    try {
      if (
        solicitud.receiverId &&
        solicitud.receiverId !== state.user.uid
      ) {
        throw new Error(
          "Esta solicitud no pertenece al usuario actual."
        );
      }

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

      const batch = writeBatch(db);

      batch.set(
        chatRef,
        {
          participants: [
            state.user.uid,
            solicitud.senderId,
          ].sort(),

          lastMessage:
            ultimoMensaje.type === "image"
              ? ultimoMensaje.text?.trim()
                ?`📷 ${ultimoMensaje.text.trim()}` 
                : "📷 Imagen"
              : ultimoMensaje.text || ultimoMensaje.texto || "",

          lastMessageSender: ultimoMensaje.senderId,

          lastMessageAt:
            ultimoMensaje.createdAt ||
            serverTimestamp(),
        },
        { merge: true }
      );

      // Trasladar todos los mensajes pendientes.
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

        batch.delete(mensajeDoc.ref);
      });

      // Marcar la solicitud como aceptada.
      batch.update(solicitudRef, {
        status: "accepted",
        acceptedAt: serverTimestamp(),
      });

      await batch.commit();

      // Abrir la conversación.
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

  return (
    <div className="requests-container">

      <button
        type="button"
        className={`requests-title ${
          expandido ? "requests-title-open" : ""
        }`}
        onClick={() =>
          setPreferenciaExpansion({
            key: solicitudesKey,
            expandido: !expandido,
          })
        }
        aria-expanded={expandido}
      >
        <span className="requests-title-text">

          <span className="requests-title-icon">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />

              <circle
                cx="9"
                cy="7"
                r="4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              />

              <path
                d="M20 8v6m3-3h-6"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </span>

          Solicitudes de chat

        </span>

        <span className="requests-title-right">

          <span className="requests-count">
            {solicitudes.length}
          </span>

          <span
            className={`requests-chevron ${
              expandido ? "requests-chevron-open" : ""
            }`}
          >
            ▾
          </span>

        </span>
      </button>

      {expandido && solicitudes.length > 0 && (
        <div className="requests-list">

          {solicitudes.map((solicitud) => (
            <button
              type="button"
              key={solicitud.id}
              className="request-item"
              onClick={() => aceptarSolicitud(solicitud)}
              disabled={Boolean(procesando)}
            >

              <Avatar
                src={solicitud.senderPhoto}
                name={solicitud.senderName || "Usuario"}
                className="request-avatar"
              />

              <div className="request-info">

                <strong>
                  {solicitud.senderName || "Nuevo contacto"}
                </strong>

                <p>
                  {procesando === solicitud.id
                    ? "Estableciendo comunicación..."
                    : "Te envió una solicitud de chat"}
                </p>

              </div>

              <span className="request-arrow">
                {procesando === solicitud.id
                  ? "..."
                  : "›"}
              </span>

            </button>
          ))}

        </div>
      )}

      {procesando && (
        <div className="request-loading">
          Estableciendo comunicación...
        </div>
      )}

    </div>
  );
}

export default Requests;