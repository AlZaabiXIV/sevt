package com.sinistero.sevt.voicecompanion

import java.net.InetAddress
import java.net.ServerSocket
import java.nio.file.Files
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class UpdateDownloadTest {
    private data class Reply(val status: Int, val range: String? = null, val body: String = "")

    @Test fun rangeRejectedThenFullDownload() {
        checkTransfer(listOf(Reply(416), Reply(200, body = "abcdef")), listOf("bytes=2-", null), listOf(416))
    }

    @Test fun validRangeAppends() {
        checkTransfer(listOf(Reply(206, "bytes 2-5/6", "cdef")), listOf("bytes=2-"), emptyList())
    }

    @Test fun mismatchedRangeRestarts() {
        checkTransfer(
            listOf(Reply(206, "bytes 2-5/8", "cdef"), Reply(200, body = "abcdef")),
            listOf("bytes=2-", null), listOf(206)
        )
    }

    @Test fun ignoredRangeReplacesPartial() {
        checkTransfer(listOf(Reply(200, body = "abcdef")), listOf("bytes=2-"), emptyList())
    }

    @Test fun repeated416StopsAfterOneRetry() {
        checkTransfer(listOf(Reply(416), Reply(416)), listOf("bytes=2-", null), listOf(416), fails = true)
    }

    private fun checkTransfer(
        replies: List<Reply>,
        expectedRequests: List<String?>,
        expectedRestarts: List<Int>,
        fails: Boolean = false
    ) {
        val directory = Files.createTempDirectory("sevt-update").toFile()
        val partial = directory.resolve("update.apk.part").apply { writeText("ab") }
        val executor = Executors.newSingleThreadExecutor()
        try {
            ServerSocket(0, 5, InetAddress.getByName("127.0.0.1")).use { server ->
                server.soTimeout = 5000
                val requests = executor.submit<List<String?>> {
                    replies.map { reply ->
                        server.accept().use { socket ->
                            socket.soTimeout = 5000
                            val headers = socket.getInputStream().bufferedReader()
                            headers.readLine()
                            val range = generateSequence { headers.readLine()?.takeIf(String::isNotEmpty) }
                                .firstRangeHeader()
                            val body = reply.body.toByteArray()
                            val response = buildString {
                                append("HTTP/1.1 ${reply.status} Response\r\n")
                                append("Connection: close\r\nContent-Length: ${body.size}\r\n")
                                reply.range?.let { append("Content-Range: $it\r\n") }
                                append("\r\n")
                            }
                            socket.getOutputStream().apply {
                                write(response.toByteArray())
                                write(body)
                                flush()
                            }
                            range
                        }
                    }
                }

                val restarts = mutableListOf<Int>()
                val transfer = {
                    UpdateDownload.fetch(
                        "http://127.0.0.1:${server.localPort}/update.apk", partial, 6,
                        { _, _, _ -> }, restarts::add
                    )
                }
                if (fails) {
                    val error = assertThrows(IllegalStateException::class.java) { transfer() }
                    assertEquals("Download HTTP 416", error.message)
                } else {
                    transfer()
                    assertEquals("abcdef", partial.readText())
                }
                assertEquals(expectedRequests, requests.get(5, TimeUnit.SECONDS))
                assertEquals(expectedRestarts, restarts)
            }
        } finally {
            executor.shutdownNow()
            directory.deleteRecursively()
        }
    }

    private fun Sequence<String>.firstRangeHeader(): String? =
        toList().find { it.startsWith("Range:", ignoreCase = true) }?.substringAfter(':')?.trim()
}
