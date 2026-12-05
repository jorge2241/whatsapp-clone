import MessageItem from "../MessageItem/MessageItem";
function MessagesList({ mensajes, usuarioId, obtenerHora, mensajesFinalRef }) {
  return <div className="chat-zona-mensajes">
    {mensajes.length === 0 && <div className="chat-vacio">¡Comienza la conversación!</div>}
    {mensajes.map((msg) => <MessageItem key={msg.id} msg={msg} esMio={msg.senderId === usuarioId} hora={obtenerHora(msg.createdAt)} />)}
    <div ref={mensajesFinalRef} />
  </div>;
}
export default MessagesList;
