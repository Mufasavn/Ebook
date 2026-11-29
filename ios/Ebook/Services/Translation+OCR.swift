import SwiftUI
import Translation
import Vision

/// Dịch cả chương (iOS 18+) bằng Apple Translation – miễn phí, chạy offline sau khi tải gói ngôn ngữ.
struct ChapterTranslationModifier: ViewModifier {
    let trigger: Int
    let texts: [String]
    let onResult: ([String]) -> Void
    let onError: (String) -> Void

    @ViewBuilder
    func body(content: Content) -> some View {
        if #available(iOS 18.0, *) {
            content.modifier(ChapterTranslator18(trigger: trigger, texts: texts, onResult: onResult, onError: onError))
        } else {
            content
        }
    }
}

@available(iOS 18.0, *)
private struct ChapterTranslator18: ViewModifier {
    let trigger: Int
    let texts: [String]
    let onResult: ([String]) -> Void
    let onError: (String) -> Void
    @State private var config: TranslationSession.Configuration?

    func body(content: Content) -> some View {
        content
            .onChange(of: trigger) { _, _ in
                guard !texts.isEmpty else { return }
                if config == nil {
                    config = TranslationSession.Configuration(source: nil, target: Locale.Language(identifier: "vi"))
                } else {
                    config?.invalidate()
                }
            }
            .translationTask(config) { session in
                let input = texts
                let requests = input.enumerated().map {
                    TranslationSession.Request(sourceText: $0.element, clientIdentifier: String($0.offset))
                }
                do {
                    let responses = try await session.translations(from: requests)
                    var out = Array(repeating: "", count: input.count)
                    for r in responses {
                        if let id = r.clientIdentifier, let i = Int(id), i < out.count { out[i] = r.targetText }
                    }
                    await MainActor.run { onResult(out) }
                } catch {
                    await MainActor.run { onError(error.localizedDescription) }
                }
            }
    }
}

/// Nhận dạng chữ trên trang PDF scan (để dịch)
enum OCR {
    static func recognize(_ image: UIImage) async -> String {
        guard let cg = image.cgImage else { return "" }
        return await withCheckedContinuation { continuation in
            DispatchQueue.global(qos: .userInitiated).async {
                let request = VNRecognizeTextRequest()
                request.recognitionLevel = .accurate
                request.usesLanguageCorrection = true
                do {
                    try VNImageRequestHandler(cgImage: cg).perform([request])
                    let lines = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }
                    continuation.resume(returning: lines.joined(separator: " "))
                } catch {
                    continuation.resume(returning: "")
                }
            }
        }
    }
}
