import { useState } from "react";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  serverTimestamp,
  writeBatch,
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
      // 1. Identificar el destino.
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
          // Crear solicitud inicial.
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

      // 2. Subir imagen si corresponde.
      let imageUrl = "";

      if (imagen) {
        if (!subirImagen) {
          throw new Error(
            "No está configurada la subida de imágenes."
          );
        }

        imageUrl = await subirImagen({
          archivo: imagen,
          destino,
          chatId,
        });
      }

      // 3. Construir mensaje.
      const nuevoMensaje = {
        senderId: usuario.uid,
        senderName:
          usuario.name || usuario.displayName || "Usuario",
        type: imagen ? "image" : "text",
        text: texto,
        ...(imagen && {
          imageUrl,
          fileName: imagen.name,
        }),
        createdAt: serverTimestamp(),
      };

      // 4. Preparar información de conversación.
      const ultimoMensaje = imagen
        ? texto.trim()
          ? `📷 ${texto.trim()}` 
          : "📷 Imagen"
        : texto;

      const datosConversacion = {
        participants: [
          usuario.uid,
          otroUsuarioId,
        ].sort(),
        lastMessage: ultimoMensaje,
        lastMessageSender: usuario.uid,
        lastMessageAt: serverTimestamp(),
      };

      let mensajeIdGuardado;

      const mensajesRef = collection(
        destinoRef,
        "messages"
      );

      // 5. Establecer la comunicación inicial.
      if (destino === "chatRequests") {
        const mensajesExistentes = await getDocs(mensajesRef);

        if (mensajesExistentes.empty) {
          const resultado = await publicarPrimerMensaje({
            chatId,
            nuevoMensaje,
          });

          if (resultado.publicado) {
            mensajeIdGuardado = resultado.mensajeId;

          } else {
            // Otro envío publicó primero.
            // Este mensaje se guarda como posterior.
            mensajeIdGuardado = await guardarMensajePosterior();
          }

        } else {
          mensajeIdGuardado = await guardarMensajePosterior();
        }

      } else {
        mensajeIdGuardado = await guardarMensajePosterior();
      }

      // 6. Actualizar inmediatamente la interfaz.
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

      // 7. Limpiar el formulario.
      setMensaje("");
      quitarImagen();

      // Guarda mensajes posteriores y actualiza
      // los datos de la conversación atómicamente.
      async function guardarMensajePosterior() {
        const mensajeRef = doc(mensajesRef);

        const batch = writeBatch(db);

        batch.set(mensajeRef, nuevoMensaje);

        batch.set(
          destinoRef,
          datosConversacion,
          { merge: true }
        );

        await batch.commit();

        return mensajeRef.id;
      }

    } catch (error) {
      console.error(
        "Error al enviar mensaje:",
        error
      );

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