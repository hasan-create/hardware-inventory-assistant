# Reflection

When I started this project, my initial idea was to use the browser's Web Speech API for voice-based inventory management. At first, I thought converting speech into text would be enough to make the transaction process easier.

However, while implementing it, I realised that speech recognition and understanding a user's intention are two different things. The Web Speech API could capture voice input and convert it into text, but it could not reliably understand ambiguous or unstructured commands. For example, when someone said something in a natural way, the application sometimes struggled to identify the correct product or understand whether the person wanted to record a sale or purchase. This made inventory updates difficult.

I then explored Whisper as another option. However, in my testing, it introduced additional latency and did not improve the overall output enough to solve the actual problem.

The biggest thing I understood was that the application needed more than speech-to-text. It needed a way to understand what the shopkeeper was trying to say.

Another challenge was language. In India, people do not always communicate in pure Hindi or English. They often mix both languages while speaking. I wanted the application to understand English, Hindi, and Hinglish commands instead of expecting users to speak in a fixed format.

After exploring different approaches, I integrated Gemini 3.5 Flash-Lite to interpret the transcribed commands and extract the transaction details. This made the voice interaction more suitable for natural and mixed-language inputs. The application now works better in my testing, although it still needs to handle unclear commands and incorrect product recognition carefully.

One thing I would avoid in the future is spending too much time trying to solve a problem with speech recognition alone when the actual requirement is understanding natural language. I would first separate speech-to-text from intent understanding and test both parts independently.

AI helped me explore different approaches and implement the language-understanding functionality. At the same time, trying different tools also took time, especially when the results did not improve the application as expected.

This project taught me that building a useful application is not just about choosing a technology. It is about understanding the user's actual difficulty, testing assumptions, and changing the approach when the first solution does not work.
