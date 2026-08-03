# bot.py
from telegram import Update, WebAppInfo, ReplyKeyboardMarkup, KeyboardButton
from telegram.ext import Application, CommandHandler, ContextTypes

async def start(update: Update, context: ContextTypes.DEFAULT_TYPE):
    keyboard = [[KeyboardButton(
        text="Play Game",
        web_app=WebAppInfo(url="https://your-domain.com")  # Your hosted URL
    )]]
    reply_markup = ReplyKeyboardMarkup(keyboard)
    
    await update.message.reply_text(
        "Welcome! Click the button to play Friendly Hopper:",
        reply_markup=reply_markup
    )

if __name__ == '__main__':
    app = Application.builder().token("YOUR_BOT_TOKEN").build()
    app.add_handler(CommandHandler("start", start))
    app.run_polling()