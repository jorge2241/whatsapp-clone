function MessageItem({ msg, esMio, hora }) {
  return (
    <div className={`chat-mensaje-fila ${esMio ? "mio" : "otro"}`}>
      <div className={`chat-burbuja ${esMio ? "mio" : "otro"}`}>
        {!esMio && <div className="chat-emisor">{msg.senderName}</div>}
        {msg.type === "image" && msg.imageUrl && <a href={msg.imageUrl} target="_blank" rel="noopener noreferrer"><img src={msg.imageUrl} alt="Imagen enviada" loading="lazy" className="chat-imagen" /></a>}
        {msg.text && <div className="chat-texto">{msg.text}</div>}
        <div className="chat-hora">{hora}{esMio && <span className="chat-visto">✓✓</span>}</div>
      </div>
    </div>
  );
}
export default MessageItem;
