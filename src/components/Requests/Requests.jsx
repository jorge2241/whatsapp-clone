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

  // Aceptar solicitud al seleccionar el contacto
  const aceptarSolicitud = async (solicitud) => {
    if (procesando) return;

    setProcesando(solicitud.id);

    try {
      const otroUsuario = state.chats.find(
        (usuario) =>
          (usuario.uid || usuario.id) === solicitud.senderId
      );

      if (!otroUsuario) {
        throw new Error("No se encontró el usuario que envió la solicitud.");
      }

      const chatId = solicitud.id;

      const solicitudRef = doc(
        db,
        "chatRequests",
        chatId
      );

      const mensajesPendientesRef = collection(
        solicitudRef,
        "messages"
      );

      const mensajesQuery = query(
        mensajesPendientesRef,
        orderBy("createdAt", "asc")
      );

      const snapshot = await getDocs(mensajesQuery);

      const mensajesPendientes = snapshot.docs.map(
        (documento) => ({
          id: documento.id,
          ...documento.data(),
        })
      );

      if (mensajesPendientes.length === 0) {
        throw new Error("La solicitud no contiene mensajes.");
      }

      const ultimoMensaje =
        mensajesPendientes[mensajesPendientes.length - 1];

      const chatRef = doc(db, "chats", chatId);

      const batch = writeBatch(db);

      // Crear conversación definitiva
      batch.set(chatRef, {
        participants: [
          state.user.uid,
          solicitud.senderId,
        ].sort(),

        lastMessage: ultimoMensaje.type === "image"
          ? ultimoMensaje.text
            ?`📷 ${ultimoMensaje.text}` 
            : "📷 Imagen"
          : ultimoMensaje.text || "",

        lastMessageSender: ultimoMensaje.senderId,

        lastMessageAt:
          ultimoMensaje.createdAt || serverTimestamp(),
      });

      // Trasladar mensajes pendientes
      mensajesPendientes.forEach((mensaje) => {
        const mensajeRef = doc(
          db,
          "chats",
          chatId,
          "messages",
          mensaje.id
        );

        const { id, ...datosMensaje } = mensaje;

        batch.set(mensajeRef, datosMensaje);
      });

      // Marcar solicitud como aceptada
      batch.update(solicitudRef, {
        status: "accepted",
        acceptedAt: serverTimestamp(),
      });

      // Guardar todos los cambios
      await batch.commit();

      // Abrir conversación
      dispatch({
        type: "SELECT_CHAT",
        payload: otroUsuario,
      });

    } catch (error) {
      console.error("Error al aceptar solicitud:", error);

      alert(
        "No se pudo aceptar la solicitud. Revisá la consola."
      );

    } finally {
      setProcesando(null);
    }
  };

  return (
    <section className="requests-container">

      <h3 className="requests-title">
        Solicitudes de mensajes
        {state.requests.length > 0 && (
          <span className="requests-count">
            {state.requests.length}
          </span>
        )}
      </h3>

      {state.requests.length === 0 ? (

        <p className="requests-empty">
          No tenés solicitudes pendientes.
        </p>

      ) : (

        state.requests.map((solicitud) => {

          const remitente = state.chats.find(
            (usuario) =>
              (usuario.uid || usuario.id) === solicitud.senderId
          );

          const nombre =
            remitente?.name ||
            solicitud.senderName ||
            "Usuario";

          const foto =
            remitente?.photo ||
            solicitud.senderPhoto ||
            "/default-avatar.png";

          return (
            <div
              key={solicitud.id}
              className="request-item"
              onClick={() => aceptarSolicitud(solicitud)}
              title="Seleccionar para aceptar la solicitud"
            >

              <img
                src={foto}
                alt={nombre}
                className="request-avatar"
              />

              <div className="request-info">

                <strong>{nombre}</strong>

                <p>
                  {solicitud.lastMessage ||
                    "Te envió un mensaje"}
                </p>

              </div>

              <span className="request-arrow">
                →
              </span>

            </div>
          );
        })

      )}

      {procesando && (
        <p className="request-loading">
          Abriendo conversación...
        </p>
      )}

    </section>
  );
}

export default Requests;