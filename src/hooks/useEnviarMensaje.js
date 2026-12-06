import { useState } from "react";

import {
  collection,
  addDoc,
  getDocs,
  serverTimestamp,
  doc,
  setDoc,
  getDoc,
} from "firebase/firestore";

import { db } from "../servicios/firebase";

function useEnviarMensaje({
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
}) {
  const [enviando, setEnviando] = useState(false);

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

    if (configuracion?.blocked) {
      alert(
        "Bloqueaste a este contacto. No podés enviarle mensajes."
      );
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
        if (!subirImagen) {
          throw new Error(
            "No está configurada la subida de imágenes."
          );
        }

        const imageUrl = await subirImagen({
          archivo: imagen,
          destino,
          chatId,
        });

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
          ? `📷 ${texto}` 
          : "📷 Imagen"
        : texto;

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

      await setDoc(
        destinoRef,
        {
          participants: [
            usuario.uid,
            otroUsuarioId,
          ].sort(),
          lastMessage: ultimoMensaje,
          lastMessageSender: usuario.uid,
          lastMessageAt: serverTimestamp(),
        },
        { merge: true }
      );

      // Actualizar inmediatamente la pantalla.
      if (mensajeIdGuardado) {
        setMensajesGuardados((prev) => {
          const actuales =
            prev.chatId === chatId ? prev.items : [];

          if (
            actuales.some(
              (msg) => msg.id === mensajeIdGuardado
            )
          ) {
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

  return {
    enviarMensaje,
    enviando,
  };
}

export default useEnviarMensaje;