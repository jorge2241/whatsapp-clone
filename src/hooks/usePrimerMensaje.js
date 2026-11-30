import { useCallback, useState } from "react";

import {
  collection,
  doc,
  getDocs,
  runTransaction,
  serverTimestamp
} from "firebase/firestore";

import { db } from "../servicios/firebase";

const usePrimerMensaje = () => {
  const [publicando, setPublicando] = useState(false);

  const publicarPrimerMensaje = useCallback(
    async ({ chatId, nuevoMensaje }) => {

      if (!chatId || !nuevoMensaje) {
        throw new Error(
          "Faltan datos para establecer la comunicación inicial."
        );
      }

      const texto =
        typeof nuevoMensaje.text === "string"
          ? nuevoMensaje.text.trim()
          : "";

      const tieneImagen = Boolean(nuevoMensaje.imageUrl);

      if (!texto && !tieneImagen) {
        throw new Error(
          "No se puede publicar un primer mensaje vacío."
        );
      }

      if (!nuevoMensaje.senderId) {
        throw new Error(
          "El primer mensaje debe tener un remitente."
        );
      }

      setPublicando(true);

      try {
        const solicitudRef = doc(db, "chatRequests", chatId);

        const mensajesRef = collection(
          solicitudRef,
          "messages"
        );

        // Comprobamos que todavía no exista ningún mensaje.
        const mensajesExistentes = await getDocs(mensajesRef);

        if (!mensajesExistentes.empty) {
          return {
            publicado: false,
            yaExistia: true
          };
        }

        // Identificador fijo: impide publicar dos primeros mensajes.
        const primerMensajeRef = doc(
          mensajesRef,
          "primer-mensaje"
        );

        const resultado = await runTransaction(
          db,
          async (transaction) => {

            const solicitudSnapshot =
              await transaction.get(solicitudRef);

            const primerMensajeSnapshot =
              await transaction.get(primerMensajeRef);

            if (!solicitudSnapshot.exists()) {
              throw new Error(
                "La solicitud de comunicación no existe."
              );
            }

            const solicitud = solicitudSnapshot.data();

            if (solicitud.status !== "pending") {
              throw new Error(
                "La solicitud ya no está pendiente."
              );
            }

            if (
              solicitud.senderId !== nuevoMensaje.senderId
            ) {
              throw new Error(
                "Solo el emisor puede publicar el primer mensaje."
              );
            }

            if (primerMensajeSnapshot.exists()) {
              return {
                publicado: false,
                yaExistia: true
              };
            }

            const mensaje = {
              ...nuevoMensaje,
              createdAt: serverTimestamp()
            };

            const ultimoMensaje =
            mensaje.type === "image"
             ? mensaje.text?.trim()
             ? `📷 ${mensaje.text}`
             : "📷 Imagen"
             : mensaje.text;

            transaction.set(
              primerMensajeRef,
              mensaje
            );

            transaction.update(solicitudRef, {
               participants: [
               solicitud.senderId,
               solicitud.receiverId
               ].sort(),
             lastMessage: ultimoMensaje,
             lastMessageSender: mensaje.senderId,
             lastMessageAt: serverTimestamp()
              });

            return {
              publicado: true,
              yaExistia: false,
              mensajeId: "primer-mensaje"
            };
          }
        );

        return resultado;

      } finally {
        setPublicando(false);
      }
    },
    []
  );

  return {
    publicarPrimerMensaje,
    publicando
  };
};

export default usePrimerMensaje;