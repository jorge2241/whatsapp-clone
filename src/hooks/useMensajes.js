import { useState, useEffect, useRef } from "react";

import {
  collection,
  onSnapshot,
  query,
  orderBy,
  doc,
} from "firebase/firestore";

import { db } from "../servicios/firebase";

function useMensajes(chatId, usuarioId) {
  const [mensajesGuardados, setMensajesGuardados] = useState({
    chatId: null,
    items: [],
  });

  const mensajesFinalRef = useRef(null);

  // Mostrar solamente los mensajes del chat seleccionado.
  const mensajes =
    mensajesGuardados.chatId === chatId
      ? mensajesGuardados.items
      : [];

  // Escuchar el chat definitivo o la solicitud pendiente.
  useEffect(() => {
    if (!chatId || !usuarioId) return;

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
          solicitud.senderId === usuarioId ||
          solicitud.receiverId === usuarioId;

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
  }, [chatId, usuarioId]);

  // Bajar automáticamente al último mensaje.
  useEffect(() => {
    mensajesFinalRef.current?.scrollIntoView({
      behavior: "smooth",
    });
  }, [mensajes]);

  return {
    mensajes,
    mensajesGuardados,
    setMensajesGuardados,
    mensajesFinalRef,
  };
}

export default useMensajes;