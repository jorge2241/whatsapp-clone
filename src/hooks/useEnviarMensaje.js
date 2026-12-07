import { useState } from "react";

import {
  collection,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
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

      // Determinar si ya existe una conversación definitiva.
      const chatSnapshot = await getDoc(chatRef);

      let destino = "chats";
      let destinoRef = chatRef;

      if (!chatSnapshot.exists()) {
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
          // Crear la solicitud inicial antes de publicar el mensaje.
          await runTransaction(db, async (transaction) => {
            const solicitudActual =
              await transaction.get(solicitudRef);

            if (solicitudActual.exists()) {
              const datos = solicitudActual.data();

              if (
                datos.senderId !== usuario.uid ||
                datos.receiverId !== otroUsuarioId ||
                datos.status !== "pending"
              ) {
                throw new Error(
                  "Ya existe una solicitud de comunicación para este contacto."
                );
              }

              return;
            }

            transaction.set(solicitudRef, {
              senderId: usuario.uid,
              senderName:
                usuario.name || usuario.displayName || "Usuario",
              senderPhoto:
                usuario.photo || usuario.photoURL || "",
              receiverId: otroUsuarioId,
              status: "pending",
              createdAt: serverTimestamp(),
            });
          });
        }

        destino = "chatRequests";
        destinoRef = solicitudRef;
      }

      // La imagen se sube antes de publicar el mensaje para que
      // el primer mensaje nunca quede guardado sin su URL.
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

      if (destino === "chatRequests") {
        // El hook decide transaccionalmente si este es el primer
        // mensaje o si ya existe uno publicado anteriormente.
        const resultado = await publicarPrimerMensaje({
          chatId,
          nuevoMensaje,
        });

        if (resultado.publicado) {
          mensajeIdGuardado = resultado.mensajeId;
        } else {
          // El primer mensaje ya existe: guardar este como posterior.
          mensajeIdGuardado = await guardarMensajePosterior({
            solicitudRef,
            chatRef,
            nuevoMensaje,
            datosConversacion,
            ultimoMensaje,
          });
        }
      } else {
        mensajeIdGuardado = await guardarMensajePosterior({
          solicitudRef: null,
          chatRef,
          nuevoMensaje,
          datosConversacion,
          ultimoMensaje,
        });
      }

      // Actualización optimista. El listener de Firestore confirmará
      // luego el documento persistido.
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

      setMensaje("");
      quitarImagen();

      async function guardarMensajePosterior({
        solicitudRef: solicitudPendienteRef,
        chatRef: conversacionRef,
        nuevoMensaje: mensajeAguardar,
        datosConversacion: datos,
        ultimoMensaje: preview,
      }) {
        const mensajeId = doc(
          collection(conversacionRef, "messages")
        ).id;

        const mensajeChatRef = doc(
          db,
          "chats",
          chatId,
          "messages",
          mensajeId
        );

        const mensajeSolicitudRef = solicitudPendienteRef
          ? doc(
              db,
              "chatRequests",
              chatId,
              "messages",
              mensajeId
            )
          : null;

        return await runTransaction(db, async (transaction) => {
          if (solicitudPendienteRef) {
            const solicitudActual =
              await transaction.get(solicitudPendienteRef);

            if (!solicitudActual.exists()) {
              throw new Error(
                "La solicitud ya no está disponible."
              );
            }

            const datosSolicitud = solicitudActual.data();

            if (datosSolicitud.status === "pending") {
              if (datosSolicitud.senderId !== usuario.uid) {
                throw new Error(
                  "Solo quien inició la solicitud puede enviar mensajes antes de la aceptación."
                );
              }

              transaction.set(
                mensajeSolicitudRef,
                mensajeAguardar
              );

              transaction.update(solicitudPendienteRef, {
                ...datos,
                lastMessage: preview,
              });

              return mensajeId;
            }

            if (datosSolicitud.status !== "accepted") {
              throw new Error(
                "La solicitud ya no permite enviar mensajes."
              );
            }

            // Si la aceptación ocurrió mientras se enviaba el mensaje,
            // escribir directamente en la conversación definitiva.
            const chatActual =
              await transaction.get(conversacionRef);

            if (!chatActual.exists()) {
              throw new Error(
                "La conversación aceptada todavía no está disponible. Volvé a intentar."
              );
            }
          } else {
            await transaction.get(conversacionRef);
          }

          transaction.set(mensajeChatRef, mensajeAguardar);

          transaction.set(
            conversacionRef,
            datos,
            { merge: true }
          );

          return mensajeId;
        });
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
